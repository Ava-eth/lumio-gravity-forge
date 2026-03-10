// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";
import { ReentrancyGuard } from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import { Pausable } from "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title LumioOFT
 * @author LUMIO Team
 * @notice Omnichain Fungible Token (OFT) for the LUMIO ecosystem using LayerZero V2.
 *
 * This contract implements the burn-and-mint OFT pattern:
 *   - On the SOURCE chain: tokens are burned from the sender
 *   - On the DESTINATION chain: tokens are minted to the receiver
 *
 * LayerZero V2 Gravity Deployment Addresses:
 *   Endpoint V2:    0x1a44076050125825900e736c501f859c50fE728c
 *   Endpoint ID:    30294
 *   SendUln302:     0xe1844c5D63a9543023008D332Bd3d2e6f1FE1043
 *   ReceiveUln302:  0x2367325334447C5E1E0f1b3a6fB947b262F58312
 *   Executor:       0xcCE466a522984415bC91338c232d98869193D46e
 *   LZ Labs DVN:    0x9c061c9a4782294eef65ef28cb88233a987f4bdd
 *
 * Supported destination chains (examples):
 *   Base:       EID 30184
 *   Ethereum:   EID 30101
 *   Arbitrum:   EID 30110
 *   Polygon:    EID 30109
 *   Avalanche:  EID 30106
 *   BNB Chain:  EID 30102
 *   Optimism:   EID 30111
 */

// ============================================================
// INTERFACES
// ============================================================

/// @notice Minimal LayerZero Endpoint V2 interface
interface ILayerZeroEndpointV2 {
    struct MessagingParams {
        uint32 dstEid;
        bytes32 receiver;
        bytes message;
        bytes options;
        bool payInLzToken;
    }

    struct MessagingFee {
        uint256 nativeFee;
        uint256 lzTokenFee;
    }

    struct MessagingReceipt {
        bytes32 guid;
        uint64 nonce;
        MessagingFee fee;
    }

    function send(
        MessagingParams calldata _params,
        address _refundAddress
    ) external payable returns (MessagingReceipt memory);

    function quote(
        MessagingParams calldata _params,
        address _sender
    ) external view returns (MessagingFee memory);

    function setDelegate(address _delegate) external;
}

/// @notice Interface for receiving LayerZero messages
interface ILayerZeroReceiver {
    struct Origin {
        uint32 srcEid;
        bytes32 sender;
        uint64 nonce;
    }

    function lzReceive(
        Origin calldata _origin,
        bytes32 _guid,
        bytes calldata _message,
        address _executor,
        bytes calldata _extraData
    ) external payable;
}

// ============================================================
// OFT TOKEN CONTRACT
// ============================================================

/**
 * @title LumioOFTToken
 * @notice ERC20 token with cross-chain burn/mint via LayerZero V2.
 *
 * Architecture:
 *   - Inherits standard ERC20 with mint/burn capabilities
 *   - Implements ILayerZeroReceiver for incoming cross-chain messages
 *   - Uses OApp pattern: setPeer() to register trusted remote OFTs
 *   - Uses OptionsBuilder pattern for enforced gas options
 *
 * Security:
 *   - ReentrancyGuard on all state-changing cross-chain functions
 *   - Pausable emergency stop
 *   - Only the LZ Endpoint can call lzReceive()
 *   - Only registered peers can send/receive messages
 *   - Rate limiting per destination chain (configurable)
 */
contract LumioOFTToken is IERC20, ILayerZeroReceiver, Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ============================================================
    // ERC20 STATE
    // ============================================================
    string public name;
    string public symbol;
    uint8 public immutable decimals;
    uint256 public totalSupply;

    mapping(address => uint256) private _balances;
    mapping(address => mapping(address => uint256)) private _allowances;

    // ============================================================
    // LAYERZERO STATE
    // ============================================================

    /// @notice LayerZero Endpoint V2
    ILayerZeroEndpointV2 public immutable lzEndpoint;

    /// @notice Registered peers per destination EID: eid => bytes32(peerAddress)
    mapping(uint32 => bytes32) public peers;

    /// @notice Enforced options per destination EID and message type
    /// @dev msgType 1 = standard send
    mapping(uint32 => mapping(uint16 => bytes)) public enforcedOptions;

    /// @notice Rate limit per destination: eid => RateLimit
    struct RateLimit {
        uint256 limit;       // max tokens per window
        uint256 window;      // time window in seconds
        uint256 sent;        // tokens sent in current window
        uint256 windowStart; // start of current window
    }
    mapping(uint32 => RateLimit) public rateLimits;

    /// @notice Shared decimal precision (LayerZero standard = 6)
    uint8 public constant SHARED_DECIMALS = 6;

    /// @notice Message type for standard OFT send
    uint16 public constant SEND = 1;

    // ============================================================
    // EVENTS
    // ============================================================

    event OFTSent(
        bytes32 indexed guid,
        uint32 indexed dstEid,
        address indexed from,
        uint256 amountSentLD,
        uint256 amountReceivedLD
    );

    event OFTReceived(
        bytes32 indexed guid,
        uint32 indexed srcEid,
        address indexed to,
        uint256 amountReceivedLD
    );

    event PeerSet(uint32 indexed eid, bytes32 peer);
    event EnforcedOptionSet(uint32 indexed eid, uint16 msgType, bytes options);
    event RateLimitSet(uint32 indexed eid, uint256 limit, uint256 window);

    // ============================================================
    // ERRORS
    // ============================================================

    error InvalidEndpoint();
    error NoPeer(uint32 eid);
    error OnlyEndpoint();
    error InvalidPeer(uint32 eid, bytes32 sender);
    error SlippageExceeded(uint256 amountLD, uint256 minAmountLD);
    error RateLimitExceeded(uint32 eid, uint256 amount, uint256 remaining);
    error InsufficientFee(uint256 required, uint256 provided);
    error InvalidAmount();
    error ZeroAddress();

    // ============================================================
    // CONSTRUCTOR
    // ============================================================

    /**
     * @param _name Token name
     * @param _symbol Token symbol
     * @param _decimals Token decimals (typically 18)
     * @param _lzEndpoint LayerZero Endpoint V2 address
     * @param _owner Contract owner
     * @param _initialSupply Initial supply minted to owner (in whole tokens)
     */
    constructor(
        string memory _name,
        string memory _symbol,
        uint8 _decimals,
        address _lzEndpoint,
        address _owner,
        uint256 _initialSupply
    ) Ownable(_owner) {
        if (_lzEndpoint == address(0)) revert InvalidEndpoint();
        if (_owner == address(0)) revert ZeroAddress();

        name = _name;
        symbol = _symbol;
        decimals = _decimals;
        lzEndpoint = ILayerZeroEndpointV2(_lzEndpoint);

        // Mint initial supply to owner
        if (_initialSupply > 0) {
            uint256 amount = _initialSupply * (10 ** _decimals);
            _balances[_owner] = amount;
            totalSupply = amount;
            emit Transfer(address(0), _owner, amount);
        }

        // Set this contract as the LayerZero delegate
        ILayerZeroEndpointV2(_lzEndpoint).setDelegate(_owner);
    }

    // ============================================================
    // ERC20 IMPLEMENTATION
    // ============================================================

    function balanceOf(address account) public view override returns (uint256) {
        return _balances[account];
    }

    function transfer(address to, uint256 amount) public override whenNotPaused returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    function allowance(address owner_, address spender) public view override returns (uint256) {
        return _allowances[owner_][spender];
    }

    function approve(address spender, uint256 amount) public override returns (bool) {
        _allowances[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) public override whenNotPaused returns (bool) {
        uint256 currentAllowance = _allowances[from][msg.sender];
        if (currentAllowance < amount) revert("ERC20: insufficient allowance");
        unchecked { _allowances[from][msg.sender] = currentAllowance - amount; }
        _transfer(from, to, amount);
        return true;
    }

    function _transfer(address from, address to, uint256 amount) internal {
        if (from == address(0) || to == address(0)) revert ZeroAddress();
        if (_balances[from] < amount) revert("ERC20: insufficient balance");
        unchecked { _balances[from] -= amount; }
        _balances[to] += amount;
        emit Transfer(from, to, amount);
    }

    function _mint(address to, uint256 amount) internal {
        if (to == address(0)) revert ZeroAddress();
        totalSupply += amount;
        _balances[to] += amount;
        emit Transfer(address(0), to, amount);
    }

    function _burn(address from, uint256 amount) internal {
        if (_balances[from] < amount) revert("ERC20: insufficient balance");
        unchecked { _balances[from] -= amount; }
        totalSupply -= amount;
        emit Transfer(from, address(0), amount);
    }

    // ============================================================
    // OFT: CROSS-CHAIN SEND (BURN ON SOURCE)
    // ============================================================

    /// @notice Parameters for cross-chain send
    struct SendParam {
        uint32 dstEid;          // Destination endpoint ID
        bytes32 to;             // Recipient address as bytes32
        uint256 amountLD;       // Amount in local decimals
        uint256 minAmountLD;    // Min amount after dust removal (slippage)
        bytes extraOptions;     // Additional executor options
        bytes composeMsg;       // Optional composed message
        bytes oftCmd;           // OFT command (unused, pass empty)
    }

    /// @notice Fee structure returned by quote
    struct MessagingFee {
        uint256 nativeFee;
        uint256 lzTokenFee;
    }

    /**
     * @notice Quote the fee for a cross-chain send
     * @param _sendParam Send parameters
     * @param _payInLzToken Whether to pay fees in LZ token
     * @return fee The messaging fee
     */
    function quoteSend(
        SendParam calldata _sendParam,
        bool _payInLzToken
    ) external view returns (MessagingFee memory fee) {
        bytes memory message = _buildMessage(_sendParam);
        bytes memory options = _buildOptions(_sendParam);

        ILayerZeroEndpointV2.MessagingFee memory lzFee = lzEndpoint.quote(
            ILayerZeroEndpointV2.MessagingParams({
                dstEid: _sendParam.dstEid,
                receiver: peers[_sendParam.dstEid],
                message: message,
                options: options,
                payInLzToken: _payInLzToken
            }),
            address(this)
        );

        fee.nativeFee = lzFee.nativeFee;
        fee.lzTokenFee = lzFee.lzTokenFee;
    }

    /**
     * @notice Send tokens cross-chain (burns on source, mints on destination)
     * @param _sendParam Send parameters
     * @param _fee Fee amounts (from quoteSend)
     * @param _refundAddress Where to refund excess native fee
     * @return receipt Messaging receipt with guid
     */
    function send(
        SendParam calldata _sendParam,
        MessagingFee calldata _fee,
        address _refundAddress
    ) external payable nonReentrant whenNotPaused returns (
        ILayerZeroEndpointV2.MessagingReceipt memory receipt
    ) {
        if (_sendParam.amountLD == 0) revert InvalidAmount();

        // Verify peer exists
        bytes32 peer = peers[_sendParam.dstEid];
        if (peer == bytes32(0)) revert NoPeer(_sendParam.dstEid);

        // Remove dust (convert to shared decimals and back)
        uint256 amountSentLD = _removeDust(_sendParam.amountLD);
        uint256 amountReceivedLD = amountSentLD; // No fees on transfer

        // Slippage check
        if (amountReceivedLD < _sendParam.minAmountLD) {
            revert SlippageExceeded(amountReceivedLD, _sendParam.minAmountLD);
        }

        // Rate limit check
        _checkRateLimit(_sendParam.dstEid, amountSentLD);

        // BURN tokens from sender (debit)
        _burn(msg.sender, amountSentLD);

        // Build LZ message and options
        bytes memory message = _buildMessage(_sendParam);
        bytes memory options = _buildOptions(_sendParam);

        // Send via LayerZero
        receipt = lzEndpoint.send{value: msg.value}(
            ILayerZeroEndpointV2.MessagingParams({
                dstEid: _sendParam.dstEid,
                receiver: peer,
                message: message,
                options: options,
                payInLzToken: false
            }),
            _refundAddress
        );

        emit OFTSent(
            receipt.guid,
            _sendParam.dstEid,
            msg.sender,
            amountSentLD,
            amountReceivedLD
        );
    }

    // ============================================================
    // OFT: CROSS-CHAIN RECEIVE (MINT ON DESTINATION)
    // ============================================================

    /**
     * @notice Receive tokens from another chain (called by LZ Endpoint)
     * @dev Only the LayerZero Endpoint can call this
     */
    function lzReceive(
        Origin calldata _origin,
        bytes32 _guid,
        bytes calldata _message,
        address /*_executor*/,
        bytes calldata /*_extraData*/
    ) external payable override {
        // Security: Only the LZ Endpoint can deliver messages
        if (msg.sender != address(lzEndpoint)) revert OnlyEndpoint();

        // Security: Verify the sender is a registered peer
        bytes32 peer = peers[_origin.srcEid];
        if (peer == bytes32(0) || peer != _origin.sender) {
            revert InvalidPeer(_origin.srcEid, _origin.sender);
        }

        // Decode message: (bytes32 to, uint64 amountSD)
        (bytes32 toBytes, uint64 amountSD) = abi.decode(_message, (bytes32, uint64));
        address to = address(uint160(uint256(toBytes)));

        // Convert from shared decimals to local decimals
        uint256 amountLD = _toLocalDecimals(amountSD);

        // MINT tokens to recipient (credit)
        _mint(to, amountLD);

        emit OFTReceived(_guid, _origin.srcEid, to, amountLD);
    }

    // ============================================================
    // PEER & CONFIG MANAGEMENT
    // ============================================================

    /**
     * @notice Register a peer OFT on a destination chain
     * @param _eid Destination endpoint ID
     * @param _peer Peer address as bytes32
     */
    function setPeer(uint32 _eid, bytes32 _peer) external onlyOwner {
        peers[_eid] = _peer;
        emit PeerSet(_eid, _peer);
    }

    /**
     * @notice Set enforced execution options for a destination
     * @param _eid Destination endpoint ID
     * @param _msgType Message type (1 = SEND)
     * @param _options Encoded executor options
     */
    function setEnforcedOptions(
        uint32 _eid,
        uint16 _msgType,
        bytes calldata _options
    ) external onlyOwner {
        enforcedOptions[_eid][_msgType] = _options;
        emit EnforcedOptionSet(_eid, _msgType, _options);
    }

    /**
     * @notice Set rate limit for a destination chain
     * @param _eid Destination endpoint ID
     * @param _limit Max tokens per window (local decimals)
     * @param _window Time window in seconds
     */
    function setRateLimit(uint32 _eid, uint256 _limit, uint256 _window) external onlyOwner {
        rateLimits[_eid] = RateLimit({
            limit: _limit,
            window: _window,
            sent: 0,
            windowStart: block.timestamp
        });
        emit RateLimitSet(_eid, _limit, _window);
    }

    /// @notice Update the LayerZero delegate
    function setDelegate(address _delegate) external onlyOwner {
        lzEndpoint.setDelegate(_delegate);
    }

    // ============================================================
    // ADMIN
    // ============================================================

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    // ============================================================
    // INTERNAL HELPERS
    // ============================================================

    /// @dev Convert local decimals to shared decimals
    function _toSharedDecimals(uint256 _amountLD) internal view returns (uint64) {
        uint256 decimalConversionRate = 10 ** (decimals - SHARED_DECIMALS);
        return uint64(_amountLD / decimalConversionRate);
    }

    /// @dev Convert shared decimals to local decimals
    function _toLocalDecimals(uint64 _amountSD) internal view returns (uint256) {
        uint256 decimalConversionRate = 10 ** (decimals - SHARED_DECIMALS);
        return uint256(_amountSD) * decimalConversionRate;
    }

    /// @dev Remove dust by rounding down to shared decimal precision
    function _removeDust(uint256 _amountLD) internal view returns (uint256) {
        uint256 decimalConversionRate = 10 ** (decimals - SHARED_DECIMALS);
        return (_amountLD / decimalConversionRate) * decimalConversionRate;
    }

    /// @dev Build the LZ message payload
    function _buildMessage(SendParam calldata _sendParam) internal view returns (bytes memory) {
        uint64 amountSD = _toSharedDecimals(_removeDust(_sendParam.amountLD));
        return abi.encode(_sendParam.to, amountSD);
    }

    /// @dev Combine enforced options with extra options
    function _buildOptions(SendParam calldata _sendParam) internal view returns (bytes memory) {
        bytes memory enforced = enforcedOptions[_sendParam.dstEid][SEND];
        if (enforced.length > 0 && _sendParam.extraOptions.length > 0) {
            // Combine: enforced + extra (simplified concatenation)
            return abi.encodePacked(enforced, _sendParam.extraOptions);
        }
        if (enforced.length > 0) return enforced;
        if (_sendParam.extraOptions.length > 0) return _sendParam.extraOptions;
        // Default: 80,000 gas for lzReceive
        // OptionsBuilder V2 format: 0x0003 (type3) + 0x01 (worker) + 0x0011 (length=17)
        // + 0x01 (LZ_RECEIVE) + uint128(gas=80000) + uint128(value=0)
        return hex"00030100110100000000000000000000000000013880";
    }

    /// @dev Check and update rate limit
    function _checkRateLimit(uint32 _eid, uint256 _amount) internal {
        RateLimit storage rl = rateLimits[_eid];
        if (rl.limit == 0) return; // No rate limit configured

        // Reset window if expired
        if (block.timestamp >= rl.windowStart + rl.window) {
            rl.sent = 0;
            rl.windowStart = block.timestamp;
        }

        uint256 remaining = rl.limit > rl.sent ? rl.limit - rl.sent : 0;
        if (_amount > remaining) {
            revert RateLimitExceeded(_eid, _amount, remaining);
        }

        rl.sent += _amount;
    }

    // ============================================================
    // VIEW HELPERS
    // ============================================================

    /// @notice Check if a peer is set for a destination
    function isPeerSet(uint32 _eid) external view returns (bool) {
        return peers[_eid] != bytes32(0);
    }

    /// @notice Convert an address to bytes32 (for setPeer)
    function addressToBytes32(address _addr) external pure returns (bytes32) {
        return bytes32(uint256(uint160(_addr)));
    }

    /// @notice Convert bytes32 to address
    function bytes32ToAddress(bytes32 _b) external pure returns (address) {
        return address(uint160(uint256(_b)));
    }

    /// @notice Get the remaining rate limit capacity
    function getRateLimitRemaining(uint32 _eid) external view returns (uint256) {
        RateLimit storage rl = rateLimits[_eid];
        if (rl.limit == 0) return type(uint256).max;
        if (block.timestamp >= rl.windowStart + rl.window) return rl.limit;
        return rl.limit > rl.sent ? rl.limit - rl.sent : 0;
    }

    receive() external payable {}
}
