// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

/**
 * @title LPMigration
 * @notice Allows users to claim ERC20 tokens by burning off-chain Lumio Points (LP).
 *         Uses signed-message verification: an oracle signs the LP amount off-chain,
 *         and this contract verifies the signature on-chain before releasing tokens.
 *
 * Security:
 *  - ReentrancyGuard prevents reentrancy attacks
 *  - Pausable for emergency stop
 *  - Nonce-based replay protection (each claim uses a unique nonce)
 *  - ECDSA signature verification against trusted oracle signer
 *  - CEI pattern throughout
 *  - Owner can withdraw unclaimed tokens
 */
contract LPMigration is ReentrancyGuard, Pausable, Ownable {
    using SafeERC20 for IERC20;
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    /// @notice The ERC20 token being distributed
    IERC20 public immutable rewardToken;

    /// @notice The trusted oracle signer address
    address public oracleSigner;

    /// @notice Exchange rate: tokens per LP unit (scaled by 1e18)
    uint256 public exchangeRate;

    /// @notice Maximum tokens claimable per wallet (0 = unlimited)
    uint256 public maxClaimPerWallet;

    /// @notice Total tokens claimed across all users
    uint256 public totalClaimed;

    /// @notice Total unique claimants
    uint256 public totalClaimants;

    /// @notice Tracks used nonces per wallet to prevent replay
    mapping(address => mapping(uint256 => bool)) public usedNonces;

    /// @notice Total tokens claimed per wallet
    mapping(address => uint256) public walletClaimed;

    // ── Events ────────────────────────────────────────────────
    event Claimed(address indexed user, uint256 lpAmount, uint256 tokenAmount, uint256 nonce);
    event OracleSignerUpdated(address indexed oldSigner, address indexed newSigner);
    event ExchangeRateUpdated(uint256 oldRate, uint256 newRate);
    event MaxClaimUpdated(uint256 oldMax, uint256 newMax);
    event TokensWithdrawn(address indexed to, uint256 amount);

    // ── Errors ────────────────────────────────────────────────
    error ZeroAddress();
    error InvalidSignature();
    error NonceAlreadyUsed(uint256 nonce);
    error ExceedsMaxClaim(uint256 requested, uint256 max, uint256 alreadyClaimed);
    error InsufficientTokenBalance(uint256 requested, uint256 available);
    error InvalidAmount();
    error InvalidRate();

    constructor(
        address _rewardToken,
        address _oracleSigner,
        uint256 _exchangeRate,
        uint256 _maxClaimPerWallet
    ) Ownable(msg.sender) {
        if (_rewardToken == address(0)) revert ZeroAddress();
        if (_oracleSigner == address(0)) revert ZeroAddress();
        if (_exchangeRate == 0) revert InvalidRate();

        rewardToken = IERC20(_rewardToken);
        oracleSigner = _oracleSigner;
        exchangeRate = _exchangeRate;
        maxClaimPerWallet = _maxClaimPerWallet;
    }

    /**
     * @notice Claim tokens by providing a signed message from the oracle
     * @param lpAmount The amount of LP being converted
     * @param nonce Unique nonce for this claim (prevents replay)
     * @param signature The oracle's ECDSA signature over (user, lpAmount, nonce, chainId, contract)
     */
    function claim(
        uint256 lpAmount,
        uint256 nonce,
        bytes calldata signature
    ) external nonReentrant whenNotPaused {
        if (lpAmount == 0) revert InvalidAmount();

        // ── Checks ────────────────────────────────────────────
        // Verify nonce not used
        if (usedNonces[msg.sender][nonce]) revert NonceAlreadyUsed(nonce);

        // Calculate token amount
        uint256 tokenAmount = (lpAmount * exchangeRate) / 1e18;
        if (tokenAmount == 0) revert InvalidAmount();

        // Check max claim per wallet
        if (maxClaimPerWallet > 0) {
            uint256 newTotal = walletClaimed[msg.sender] + tokenAmount;
            if (newTotal > maxClaimPerWallet) {
                revert ExceedsMaxClaim(tokenAmount, maxClaimPerWallet, walletClaimed[msg.sender]);
            }
        }

        // Check contract has enough tokens
        uint256 balance = rewardToken.balanceOf(address(this));
        if (balance < tokenAmount) revert InsufficientTokenBalance(tokenAmount, balance);

        // Verify signature
        bytes32 messageHash = keccak256(
            abi.encodePacked(
                msg.sender,
                lpAmount,
                nonce,
                block.chainid,
                address(this)
            )
        );
        bytes32 ethSignedHash = messageHash.toEthSignedMessageHash();
        address recoveredSigner = ethSignedHash.recover(signature);
        if (recoveredSigner != oracleSigner) revert InvalidSignature();

        // ── Effects ───────────────────────────────────────────
        usedNonces[msg.sender][nonce] = true;
        
        if (walletClaimed[msg.sender] == 0) {
            totalClaimants++;
        }
        walletClaimed[msg.sender] += tokenAmount;
        totalClaimed += tokenAmount;

        // ── Interactions ──────────────────────────────────────
        rewardToken.safeTransfer(msg.sender, tokenAmount);

        emit Claimed(msg.sender, lpAmount, tokenAmount, nonce);
    }

    // ── Admin Functions ───────────────────────────────────────

    function setOracleSigner(address _newSigner) external onlyOwner {
        if (_newSigner == address(0)) revert ZeroAddress();
        address old = oracleSigner;
        oracleSigner = _newSigner;
        emit OracleSignerUpdated(old, _newSigner);
    }

    function setExchangeRate(uint256 _newRate) external onlyOwner {
        if (_newRate == 0) revert InvalidRate();
        uint256 old = exchangeRate;
        exchangeRate = _newRate;
        emit ExchangeRateUpdated(old, _newRate);
    }

    function setMaxClaimPerWallet(uint256 _newMax) external onlyOwner {
        uint256 old = maxClaimPerWallet;
        maxClaimPerWallet = _newMax;
        emit MaxClaimUpdated(old, _newMax);
    }

    function withdrawTokens(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        rewardToken.safeTransfer(to, amount);
        emit TokensWithdrawn(to, amount);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    // ── View Functions ────────────────────────────────────────

    function getClaimable(address user) external view returns (uint256) {
        if (maxClaimPerWallet == 0) return type(uint256).max;
        uint256 claimed = walletClaimed[user];
        return maxClaimPerWallet > claimed ? maxClaimPerWallet - claimed : 0;
    }

    function getContractTokenBalance() external view returns (uint256) {
        return rewardToken.balanceOf(address(this));
    }
}
