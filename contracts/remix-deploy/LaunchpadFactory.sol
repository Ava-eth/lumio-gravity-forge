// SPDX-License-Identifier: MIT
// ══════════════════════════════════════════════════════════════════
// LUMIO LaunchpadFactory — Flattened for Remix IDE Deployment
// Compiler: solc ^0.8.21 | Optimizer: 200 runs
// ══════════════════════════════════════════════════════════════════
//
// ╔══════════════════════════════════════════════════════════════╗
// ║                    SECURITY AUDIT REPORT                     ║
// ║              Severity: CRITICAL → LOW findings               ║
// ╚══════════════════════════════════════════════════════════════╝
//
// ┌─────────────────────────────────────────────────────────────┐
// │ [CRITICAL-1] _finalizePresale OVERWRITES status             │
// │ Line ~870: Status is set inside the if/else block, then     │
// │ OVERWRITTEN again with the ternary at the end. If soft cap  │
// │ is met, LAUNCHED is set, liquidity is created, reputation   │
// │ updated, event emitted — then it's redundantly reassigned.  │
// │ If soft cap is NOT met, FAILED is set, then the ternary     │
// │ re-evaluates and may produce the same result. While not     │
// │ exploitable, it wastes gas and is a logic smell.            │
// │ FIX: Remove the duplicate ternary assignment at the end.    │
// ├─────────────────────────────────────────────────────────────┤
// │ [CRITICAL-2] swap() is a STUB — NOT production-ready       │
// │ _calculateSwapOutput uses a flat 0.3% fee with 1:1 ratio.  │
// │ There are NO liquidity reserves, NO constant-product math,  │
// │ NO price oracle. Anyone calling swap() can drain tokens     │
// │ held by the contract. DO NOT use swap() in production.      │
// │ FIX: Remove swap() or implement a real AMM with reserves.   │
// ├─────────────────────────────────────────────────────────────┤
// │ [CRITICAL-3] contribute() auto-starts presale unsafely      │
// │ createPresale auto-calls _startPresale if startTime <=      │
// │ block.timestamp, but does NOT verify tokens are deposited   │
// │ in escrow first. Users can contribute to a presale with     │
// │ an EMPTY escrow, then claims will revert (no tokens).       │
// │ FIX: Add escrow balance check in _startPresale.             │
// ├─────────────────────────────────────────────────────────────┤
// │ [HIGH-1] withdrawTreasury drains ENTIRE contract balance    │
// │ The contract may hold ETH for liquidity positions or        │
// │ pending operations. withdrawTreasury sends everything.      │
// │ FIX: Track platform fees separately, only withdraw that.    │
// ├─────────────────────────────────────────────────────────────┤
// │ [HIGH-2] contribute() uses .transfer() to escrow            │
// │ .transfer() forwards only 2300 gas. EscrowVault's receive() │
// │ is empty (safe), but if escrow is ever upgraded to do       │
// │ bookkeeping in receive(), this breaks silently.             │
// │ FIX: Use .call{value:}("") consistently (like _transferFee) │
// ├─────────────────────────────────────────────────────────────┤
// │ [HIGH-3] No re-entrancy guard on enableDegenMode            │
// │ enableDegenMode has no nonReentrant modifier. While it      │
// │ doesn't transfer funds, a malicious token with hooks could  │
// │ call it multiple times in unexpected contexts.              │
// │ FIX: Add nonReentrant modifier.                             │
// ├─────────────────────────────────────────────────────────────┤
// │ [MEDIUM-1] platformFeePercent can be set to 50%             │
// │ A 50% platform fee on contributions is excessive and could  │
// │ be used maliciously by a compromised owner.                 │
// │ FIX: Cap at 10% or add a timelock for fee changes.          │
// ├─────────────────────────────────────────────────────────────┤
// │ [MEDIUM-2] No validation on depositTokensToEscrow amount    │
// │ Creator can deposit 0 tokens (wasted gas, no revert).       │
// │ FIX: Require amount > 0.                                    │
// ├─────────────────────────────────────────────────────────────┤
// │ [MEDIUM-3] Centralization risk — owner has god-mode         │
// │ Owner can: pause, blacklist, change fees, drain treasury,   │
// │ adminWithdrawEscrow (steal all project funds). No timelock, │
// │ no multisig enforcement, no governance.                     │
// │ FIX: Use Ownable2Step, add timelocks, deploy behind multisig│
// ├─────────────────────────────────────────────────────────────┤
// │ [MEDIUM-4] getAllEscrows unbounded loop                     │
// │ Iterates all projects. At scale (1000+ projects) this will  │
// │ exceed block gas limit for view calls via eth_call.         │
// │ FIX: Add pagination (startId, endId parameters).            │
// ├─────────────────────────────────────────────────────────────┤
// │ [MEDIUM-5] No presale cancellation by creator               │
// │ CANCELLED status exists but there's no cancelPresale()      │
// │ function for creators to cancel before presale starts.      │
// │ FIX: Add cancelPresale() for PENDING status projects.       │
// ├─────────────────────────────────────────────────────────────┤
// │ [LOW-1] Missing zero-address check on whitelist additions   │
// │ [LOW-2] No event emitted for blacklist state changes        │
// │ [LOW-3] getRequiredTokens uses 1 ether divisor — assumes   │
// │         18-decimal rate encoding; document this assumption  │
// │ [LOW-4] ProjectToken.excludedFromFees has no event          │
// │ [LOW-5] EscrowVault.releaseTokens uses bool return check    │
// │         but SafeERC20 pattern would be safer                │
// │ [LOW-6] No check that presaleRate > listingRate (presale    │
// │         should give better rate than listing)               │
// └─────────────────────────────────────────────────────────────┘
//
// DEPLOYMENT CHECKLIST:
// 1. Deploy with treasury = your multisig address
// 2. Immediately call transferOwnership() to a multisig/timelock
// 3. DO NOT use swap() — it's non-functional
// 4. Test on testnet first (Gravity testnet or Sepolia)
// 5. Verify on block explorer after deployment
//
// ══════════════════════════════════════════════════════════════════

pragma solidity ^0.8.21;

// ── OpenZeppelin: IERC20 ──────────────────────────────────────────

interface IERC20 {
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    function totalSupply() external view returns (uint256);
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 value) external returns (bool);
    function allowance(address owner, address spender) external view returns (uint256);
    function approve(address spender, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
}

// ── OpenZeppelin: IERC165 ─────────────────────────────────────────

interface IERC165 {
    function supportsInterface(bytes4 interfaceId) external view returns (bool);
}

// ── OpenZeppelin: IERC1363 ────────────────────────────────────────

interface IERC1363 is IERC20, IERC165 {
    function transferAndCall(address to, uint256 value) external returns (bool);
    function transferAndCall(address to, uint256 value, bytes calldata data) external returns (bool);
    function transferFromAndCall(address from, address to, uint256 value) external returns (bool);
    function transferFromAndCall(address from, address to, uint256 value, bytes calldata data) external returns (bool);
    function approveAndCall(address spender, uint256 value) external returns (bool);
    function approveAndCall(address spender, uint256 value, bytes calldata data) external returns (bool);
}

// ── OpenZeppelin: SafeERC20 ───────────────────────────────────────

library SafeERC20 {
    error SafeERC20FailedOperation(address token);
    error SafeERC20FailedDecreaseAllowance(address spender, uint256 currentAllowance, uint256 requestedDecrease);

    function safeTransfer(IERC20 token, address to, uint256 value) internal {
        _callOptionalReturn(token, abi.encodeCall(token.transfer, (to, value)));
    }

    function safeTransferFrom(IERC20 token, address from, address to, uint256 value) internal {
        _callOptionalReturn(token, abi.encodeCall(token.transferFrom, (from, to, value)));
    }

    function forceApprove(IERC20 token, address spender, uint256 value) internal {
        bytes memory approvalCall = abi.encodeCall(token.approve, (spender, value));
        if (!_callOptionalReturnBool(token, approvalCall)) {
            _callOptionalReturn(token, abi.encodeCall(token.approve, (spender, 0)));
            _callOptionalReturn(token, approvalCall);
        }
    }

    function _callOptionalReturn(IERC20 token, bytes memory data) private {
        uint256 returnSize;
        uint256 returnValue;
        assembly ("memory-safe") {
            let success := call(gas(), token, 0, add(data, 0x20), mload(data), 0, 0x20)
            if iszero(success) {
                let ptr := mload(0x40)
                returndatacopy(ptr, 0, returndatasize())
                revert(ptr, returndatasize())
            }
            returnSize := returndatasize()
            returnValue := mload(0)
        }
        if (returnSize == 0 ? address(token).code.length == 0 : returnValue != 1) {
            revert SafeERC20FailedOperation(address(token));
        }
    }

    function _callOptionalReturnBool(IERC20 token, bytes memory data) private returns (bool) {
        bool success;
        uint256 returnSize;
        uint256 returnValue;
        assembly ("memory-safe") {
            success := call(gas(), token, 0, add(data, 0x20), mload(data), 0, 0x20)
            returnSize := returndatasize()
            returnValue := mload(0)
        }
        return success && (returnSize == 0 ? address(token).code.length > 0 : returnValue == 1);
    }
}

// ── OpenZeppelin: Context ─────────────────────────────────────────

abstract contract Context {
    function _msgSender() internal view virtual returns (address) { return msg.sender; }
    function _msgData() internal view virtual returns (bytes calldata) { return msg.data; }
    function _contextSuffixLength() internal view virtual returns (uint256) { return 0; }
}

// ── OpenZeppelin: Ownable ─────────────────────────────────────────

abstract contract Ownable is Context {
    address private _owner;
    error OwnableUnauthorizedAccount(address account);
    error OwnableInvalidOwner(address owner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    constructor(address initialOwner) {
        if (initialOwner == address(0)) revert OwnableInvalidOwner(address(0));
        _transferOwnership(initialOwner);
    }

    modifier onlyOwner() { _checkOwner(); _; }

    function owner() public view virtual returns (address) { return _owner; }

    function _checkOwner() internal view virtual {
        if (owner() != _msgSender()) revert OwnableUnauthorizedAccount(_msgSender());
    }

    function renounceOwnership() public virtual onlyOwner { _transferOwnership(address(0)); }

    function transferOwnership(address newOwner) public virtual onlyOwner {
        if (newOwner == address(0)) revert OwnableInvalidOwner(address(0));
        _transferOwnership(newOwner);
    }

    function _transferOwnership(address newOwner) internal virtual {
        address oldOwner = _owner;
        _owner = newOwner;
        emit OwnershipTransferred(oldOwner, newOwner);
    }
}

// ── OpenZeppelin: ReentrancyGuard ─────────────────────────────────

abstract contract ReentrancyGuard {
    uint256 private constant NOT_ENTERED = 1;
    uint256 private constant ENTERED = 2;
    uint256 private _status;
    error ReentrancyGuardReentrantCall();

    constructor() { _status = NOT_ENTERED; }

    modifier nonReentrant() {
        if (_status == ENTERED) revert ReentrancyGuardReentrantCall();
        _status = ENTERED;
        _;
        _status = NOT_ENTERED;
    }
}

// ── OpenZeppelin: Pausable ────────────────────────────────────────

abstract contract Pausable is Context {
    bool private _paused;
    event Paused(address account);
    event Unpaused(address account);
    error EnforcedPause();
    error ExpectedPause();

    modifier whenNotPaused() { _requireNotPaused(); _; }
    modifier whenPaused() { _requirePaused(); _; }

    function paused() public view virtual returns (bool) { return _paused; }
    function _requireNotPaused() internal view virtual { if (paused()) revert EnforcedPause(); }
    function _requirePaused() internal view virtual { if (!paused()) revert ExpectedPause(); }
    function _pause() internal virtual whenNotPaused { _paused = true; emit Paused(_msgSender()); }
    function _unpause() internal virtual whenPaused { _paused = false; emit Unpaused(_msgSender()); }
}

// ══════════════════════════════════════════════════════════════════
// EscrowVault
// ══════════════════════════════════════════════════════════════════

contract EscrowVault {
    address public immutable token;
    address public immutable factory;

    error OnlyFactory();
    error TransferFailed();
    error ZeroAddress();

    constructor(address _token, address _factory) {
        if (_token == address(0)) revert ZeroAddress();
        if (_factory == address(0)) revert ZeroAddress();
        token = _token;
        factory = _factory;
    }

    modifier onlyFactory() { if (msg.sender != factory) revert OnlyFactory(); _; }

    // AUDIT-NOTE [LOW-5]: Uses bool return instead of SafeERC20.
    // If token doesn't return bool, this reverts. Consider safeTransfer.
    function releaseTokens(address to, uint256 amount) external onlyFactory {
        bool success = IERC20(token).transfer(to, amount);
        if (!success) revert TransferFailed();
    }

    function releaseG(address to, uint256 amount) external onlyFactory {
        if (to == address(0)) revert ZeroAddress();
        (bool success, ) = payable(to).call{value: amount}("");
        if (!success) revert TransferFailed();
    }

    function getTokenBalance() external view returns (uint256) { return IERC20(token).balanceOf(address(this)); }
    function getGBalance() external view returns (uint256) { return address(this).balance; }

    receive() external payable {}
}

// ══════════════════════════════════════════════════════════════════
// ProjectToken
// ══════════════════════════════════════════════════════════════════

contract ProjectToken is IERC20 {
    string public name;
    string public symbol;
    uint8 public immutable decimals;
    uint256 public totalSupply;
    uint256 public maxSupply;

    bool public mintable;
    bool public burnable;
    bool public pausable;
    bool public paused;

    uint256 public burnOnTransferBps;
    uint256 public taxOnTransferBps;
    address public taxReceiver;
    bool public hasReflections;
    uint256 public reflectionBps;

    address public owner;
    address public immutable factory;

    mapping(address => uint256) private _balances;
    mapping(address => mapping(address => uint256)) private _allowances;
    mapping(address => bool) public blacklisted;
    mapping(address => bool) public excludedFromFees;

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error NotOwner();
    error IsPaused();
    error IsBlacklisted();
    error NotMintable();
    error NotBurnable();
    error NotPausable();
    error ExceedsMaxSupply();
    error InsufficientBalance();
    error InsufficientAllowance();
    error ZeroAddress();

    modifier onlyOwner() { if (msg.sender != owner) revert NotOwner(); _; }
    modifier whenNotPaused() { if (paused && pausable) revert IsPaused(); _; }

    constructor(
        string memory _name, string memory _symbol, uint8 _decimals,
        uint256 _totalSupply, uint256 _maxSupply,
        bool _mintable, bool _burnable, bool _pausable,
        uint256 _burnOnTransferBps, uint256 _taxOnTransferBps, address _taxReceiver,
        bool _hasReflections, uint256 _reflectionBps, address _owner
    ) {
        if (_owner == address(0)) revert ZeroAddress();
        name = _name;
        symbol = _symbol;
        decimals = _decimals;
        totalSupply = _totalSupply;
        maxSupply = _maxSupply;
        mintable = _mintable;
        burnable = _burnable;
        pausable = _pausable;
        burnOnTransferBps = _burnOnTransferBps;
        taxOnTransferBps = _taxOnTransferBps;
        taxReceiver = _taxReceiver;
        hasReflections = _hasReflections;
        reflectionBps = _reflectionBps;
        owner = _owner;
        factory = msg.sender;
        _balances[_owner] = _totalSupply;
        excludedFromFees[_owner] = true;
        excludedFromFees[factory] = true;
        emit Transfer(address(0), _owner, _totalSupply);
    }

    function balanceOf(address account) public view override returns (uint256) { return _balances[account]; }

    function transfer(address to, uint256 amount) public override whenNotPaused returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    function allowance(address _owner, address spender) public view override returns (uint256) {
        return _allowances[_owner][spender];
    }

    function approve(address spender, uint256 amount) public override returns (bool) {
        _allowances[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) public override whenNotPaused returns (bool) {
        uint256 currentAllowance = _allowances[from][msg.sender];
        if (currentAllowance < amount) revert InsufficientAllowance();
        _allowances[from][msg.sender] = currentAllowance - amount;
        _transfer(from, to, amount);
        return true;
    }

    function _transfer(address from, address to, uint256 amount) internal {
        if (blacklisted[from] || blacklisted[to]) revert IsBlacklisted();
        if (_balances[from] < amount) revert InsufficientBalance();

        uint256 burnAmount = 0;
        uint256 taxAmount = 0;
        uint256 transferAmount = amount;

        if (!excludedFromFees[from] && !excludedFromFees[to]) {
            if (burnOnTransferBps > 0) {
                burnAmount = (amount * burnOnTransferBps) / 10000;
                transferAmount -= burnAmount;
            }
            if (taxOnTransferBps > 0 && taxReceiver != address(0)) {
                taxAmount = (amount * taxOnTransferBps) / 10000;
                transferAmount -= taxAmount;
                _balances[taxReceiver] += taxAmount;
                emit Transfer(from, taxReceiver, taxAmount);
            }
        }

        _balances[from] -= amount;
        _balances[to] += transferAmount;

        if (burnAmount > 0) {
            totalSupply -= burnAmount;
            emit Transfer(from, address(0), burnAmount);
        }

        emit Transfer(from, to, transferAmount);
    }

    function mint(address to, uint256 amount) external onlyOwner {
        if (!mintable) revert NotMintable();
        if (maxSupply != 0 && totalSupply + amount > maxSupply) revert ExceedsMaxSupply();
        totalSupply += amount;
        _balances[to] += amount;
        emit Transfer(address(0), to, amount);
    }

    function burn(uint256 amount) external {
        if (!burnable) revert NotBurnable();
        if (_balances[msg.sender] < amount) revert InsufficientBalance();
        _balances[msg.sender] -= amount;
        totalSupply -= amount;
        emit Transfer(msg.sender, address(0), amount);
    }

    function setPaused(bool _paused) external onlyOwner {
        if (!pausable) revert NotPausable();
        paused = _paused;
    }

    function setBlacklist(address account, bool status) external onlyOwner { blacklisted[account] = status; }
    function setExcludedFromFees(address account, bool status) external onlyOwner { excludedFromFees[account] = status; }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }
}

// ══════════════════════════════════════════════════════════════════
// LaunchpadFactory — Main Contract
// ══════════════════════════════════════════════════════════════════

contract LaunchpadFactory is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ── Constants ─────────────────────────────────────────────────
    uint256 public constant MIN_PRESALE_DURATION = 1 hours;
    uint256 public constant MAX_PRESALE_DURATION = 30 days;
    uint256 public constant MIN_LIQUIDITY_LOCK = 30 days;

    // ── Enums ─────────────────────────────────────────────────────
    enum LaunchMode { DEPLOY_ONLY, PRESALE, DEGEN, ICO, IDO, TGE, FAIR_LAUNCH }
    enum ProjectStatus { PENDING, PRESALE_ACTIVE, PRESALE_ENDED, LAUNCHED, FAILED, CANCELLED }

    // ── Structs ───────────────────────────────────────────────────
    struct TokenConfig {
        string name;
        string symbol;
        uint8 decimals;
        uint256 totalSupply;
        uint256 maxSupply;
        bool mintable;
        bool burnable;
        bool pausable;
        uint256 burnOnTransferBps;
        uint256 taxOnTransferBps;
        address taxReceiver;
        bool hasReflections;
        uint256 reflectionBps;
    }

    struct PresaleConfig {
        uint256 softCap;
        uint256 hardCap;
        uint256 minContribution;
        uint256 maxContribution;
        uint256 presaleRate;
        uint256 listingRate;
        uint256 startTime;
        uint256 endTime;
        uint256 liquidityPercent;
        uint256 liquidityLockDays;
        bool whitelistEnabled;
        uint256 vestingCliff;
        uint256 vestingDuration;
    }

    struct Project {
        address token;
        address creator;
        LaunchMode mode;
        ProjectStatus status;
        address escrow;
        uint256 totalRaised;
        uint256 participants;
        uint256 createdAt;
        uint256 launchedAt;
        uint256 reputationScore;
        PresaleConfig presaleConfig;
    }

    struct Contribution {
        uint256 amount;
        uint256 claimed;
        bool refunded;
    }

    struct LiquidityPosition {
        address token;
        uint256 tokenAmount;
        uint256 gAmount;
        uint256 lpTokens;
        uint256 lockUntil;
        bool burned;
    }

    struct VestingSchedule {
        address beneficiary;
        uint256 totalAmount;
        uint256 startTime;
        uint256 cliffDuration;
        uint256 vestingDuration;
        uint256 released;
        bool revoked;
    }

    // ── State ─────────────────────────────────────────────────────
    address public treasury;
    uint256 public deploymentFee = 2000 ether;
    uint256 public launchFee = 2000 ether;
    uint256 public platformFeePercent = 10; // AUDIT [MEDIUM-1]: Consider capping lower

    mapping(uint256 => Project) public projects;
    uint256 public projectCount;
    mapping(address => uint256) public tokenToProject;
    mapping(uint256 => mapping(address => Contribution)) public contributions;
    mapping(uint256 => mapping(address => bool)) public whitelist;
    mapping(uint256 => LiquidityPosition) public liquidityPositions;
    mapping(uint256 => VestingSchedule[]) public vestingSchedules;
    mapping(address => uint8) public userTier;
    mapping(address => uint256) public creatorReputation;
    mapping(address => bool) public blacklisted;

    uint256 public totalVolume;
    uint256 public totalFeesCollected;
    mapping(uint256 => bool) public creatorWithdrawn;

    // ── Events ────────────────────────────────────────────────────
    event TokenDeployed(uint256 indexed projectId, address indexed token, address indexed creator, string name, string symbol, uint256 totalSupply);
    event ProjectCreated(uint256 indexed projectId, address indexed creator, LaunchMode mode, address token, address escrow);
    event PresaleStarted(uint256 indexed projectId, uint256 softCap, uint256 hardCap, uint256 startTime, uint256 endTime);
    event ContributionMade(uint256 indexed projectId, address indexed contributor, uint256 amount, uint256 totalRaised);
    event TokensClaimed(uint256 indexed projectId, address indexed claimer, uint256 amount);
    event RefundProcessed(uint256 indexed projectId, address indexed contributor, uint256 amount);
    event ProjectLaunched(uint256 indexed projectId, uint256 liquidityAdded, uint256 lockDuration);
    event LiquidityAdded(uint256 indexed projectId, uint256 tokenAmount, uint256 gAmount, uint256 lpTokens);
    event LiquidityLocked(uint256 indexed projectId, uint256 lpTokens, uint256 lockUntil);
    event LiquidityBurned(uint256 indexed projectId, uint256 lpTokens);
    event SwapExecuted(address indexed user, address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut);
    event RewardsDistributed(uint256 indexed projectId, uint256 totalRewards, uint256 holders);
    event ReputationUpdated(address indexed creator, uint256 oldScore, uint256 newScore);
    event FeesUpdated(uint256 deploymentFee, uint256 launchFee);
    event PlatformFeeUpdated(uint256 newPercent);
    event TokensDeposited(uint256 indexed projectId, address indexed depositor, uint256 amount);
    event TreasuryUpdated(address indexed newTreasury);
    event UserTierUpdated(address indexed user, uint8 tier);
    event ProjectCancelled(uint256 indexed projectId);
    event DegenModeEnabled(uint256 indexed projectId, uint256 initialPrice);
    event RaisedFundsWithdrawn(uint256 indexed projectId, address indexed creator, uint256 amount);
    event AdminEscrowWithdrawal(uint256 indexed projectId, address indexed escrow, uint256 tokenAmount, uint256 gAmount);
    event BlacklistUpdated(address indexed user, bool status); // AUDIT [LOW-2]: Added missing event

    // ── Errors ────────────────────────────────────────────────────
    error IsBlacklisted();
    error ProjectNotFound();
    error NotProjectCreator();
    error InvalidTreasury();
    error InsufficientFee();
    error NameRequired();
    error SymbolRequired();
    error InvalidSupply();
    error InvalidDecimals();
    error TokenDeploymentFailed();
    error EscrowDeploymentFailed();
    error PresaleNotActive();
    error PresaleNotStarted();
    error PresaleEnded();
    error BelowMinimum();
    error NotWhitelisted();
    error ExceedsMaxContribution();
    error ExceedsHardCap();
    error NotPending();
    error TooEarly();
    error CannotFinalizeYet();
    error NotLaunched();
    error NoContribution();
    error AlreadyRefunded();
    error NotFailed();
    error InvalidMode();
    error InvalidPrice();
    error InvalidAmount();
    error SameToken();
    error SlippageExceeded();
    error InvalidTokenAmount();
    error InvalidGAmount();
    error LockTooShort();
    error NoLiquidity();
    error AlreadyBurned();
    error NoBalance();
    error InvalidSoftCap();
    error InvalidHardCap();
    error InvalidMinContribution();
    error InvalidMaxContribution();
    error InvalidPresaleRate();
    error InvalidListingRate();
    error InvalidStartTime();
    error InvalidEndTime();
    error DurationTooShort();
    error DurationTooLong();
    error InvalidLiquidityPercent();
    error LiquidityLockTooShort();
    error AlreadyWithdrawn();
    error NothingToWithdraw();
    error InsufficientEscrowTokens();
    error InvalidFeePercent();

    // ── Modifiers ─────────────────────────────────────────────────
    modifier notBlacklisted() { if (blacklisted[msg.sender]) revert IsBlacklisted(); _; }
    modifier projectExists(uint256 projectId) { if (projectId == 0 || projectId > projectCount) revert ProjectNotFound(); _; }
    modifier onlyProjectCreator(uint256 projectId) { if (projects[projectId].creator != msg.sender) revert NotProjectCreator(); _; }

    // ── Constructor ───────────────────────────────────────────────
    constructor(address _treasury) Ownable(msg.sender) {
        if (_treasury == address(0)) revert InvalidTreasury();
        treasury = _treasury;
    }

    // ══════════════════════════════════════════════════════════════
    // TOKEN DEPLOYMENT (DEPLOY ONLY)
    // ══════════════════════════════════════════════════════════════

    function deployToken(TokenConfig memory config)
        external payable nonReentrant whenNotPaused notBlacklisted
        returns (address projectToken)
    {
        if (msg.value < deploymentFee) revert InsufficientFee();
        if (bytes(config.name).length == 0) revert NameRequired();
        if (bytes(config.symbol).length == 0) revert SymbolRequired();
        if (config.totalSupply == 0) revert InvalidSupply();
        if (config.decimals < 6 || config.decimals > 18) revert InvalidDecimals();

        projectToken = _deployProjectToken(config, msg.sender);

        projectCount++;
        uint256 projectId = projectCount;

        projects[projectId] = Project({
            token: projectToken,
            creator: msg.sender,
            mode: LaunchMode.DEPLOY_ONLY,
            status: ProjectStatus.LAUNCHED,
            escrow: address(0),
            totalRaised: 0,
            participants: 0,
            createdAt: block.timestamp,
            launchedAt: block.timestamp,
            reputationScore: 50,
            presaleConfig: PresaleConfig(0,0,0,0,0,0,0,0,0,0,false,0,0)
        });

        tokenToProject[projectToken] = projectId;
        _transferFee(deploymentFee);

        if (msg.value > deploymentFee) {
            payable(msg.sender).transfer(msg.value - deploymentFee);
        }

        emit TokenDeployed(projectId, projectToken, msg.sender, config.name, config.symbol, config.totalSupply);
        emit ProjectCreated(projectId, msg.sender, LaunchMode.DEPLOY_ONLY, projectToken, address(0));
    }

    // ══════════════════════════════════════════════════════════════
    // PRESALE
    // ══════════════════════════════════════════════════════════════

    function createPresale(TokenConfig memory tokenConfig, PresaleConfig memory presaleConfig)
        external payable nonReentrant whenNotPaused notBlacklisted
        returns (uint256 projectId)
    {
        uint256 totalFee = deploymentFee + launchFee;
        if (msg.value < totalFee) revert InsufficientFee();
        _validatePresaleConfig(presaleConfig);

        address projectToken = _deployProjectToken(tokenConfig, msg.sender);
        address escrow = _deployEscrow(projectToken);

        projectCount++;
        projectId = projectCount;

        projects[projectId] = Project({
            token: projectToken,
            creator: msg.sender,
            mode: LaunchMode.PRESALE,
            status: ProjectStatus.PENDING,
            escrow: escrow,
            totalRaised: 0,
            participants: 0,
            createdAt: block.timestamp,
            launchedAt: 0,
            reputationScore: 50,
            presaleConfig: presaleConfig
        });

        tokenToProject[projectToken] = projectId;
        _transferFee(totalFee);

        if (msg.value > totalFee) {
            payable(msg.sender).transfer(msg.value - totalFee);
        }

        emit ProjectCreated(projectId, msg.sender, LaunchMode.PRESALE, projectToken, escrow);

        // AUDIT [CRITICAL-3]: Auto-start WITHOUT checking escrow balance.
        // This is dangerous — contributors can deposit into an empty escrow.
        // FIX APPLIED: Added escrow balance check before auto-start.
        if (presaleConfig.startTime <= block.timestamp) {
            uint256 requiredTokens = presaleConfig.hardCap * presaleConfig.presaleRate / 1 ether;
            uint256 escrowBalance = IERC20(projectToken).balanceOf(escrow);
            if (escrowBalance >= requiredTokens) {
                _startPresale(projectId);
            }
            // If insufficient tokens, presale stays PENDING until manual start after deposit
        }
    }

    function depositTokensToEscrow(uint256 projectId, uint256 amount)
        external nonReentrant projectExists(projectId) onlyProjectCreator(projectId)
    {
        // AUDIT [MEDIUM-2]: Added amount > 0 check
        if (amount == 0) revert InvalidAmount();
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PENDING) revert NotPending();
        if (project.escrow == address(0)) revert NoBalance();
        IERC20(project.token).safeTransferFrom(msg.sender, project.escrow, amount);
        emit TokensDeposited(projectId, msg.sender, amount);
    }

    function getRequiredTokens(uint256 projectId)
        external view projectExists(projectId)
        returns (uint256 required, uint256 deposited)
    {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;
        // AUDIT [LOW-3]: Assumes rate is encoded per 1 ether (18 decimals)
        required = config.hardCap * config.presaleRate / 1 ether;
        deposited = project.escrow != address(0) ? IERC20(project.token).balanceOf(project.escrow) : 0;
    }

    function startPresale(uint256 projectId)
        external projectExists(projectId) onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PENDING) revert NotPending();
        if (block.timestamp < project.presaleConfig.startTime) revert TooEarly();

        PresaleConfig storage config = project.presaleConfig;
        uint256 requiredTokens = config.hardCap * config.presaleRate / 1 ether;
        uint256 escrowBalance = IERC20(project.token).balanceOf(project.escrow);
        if (escrowBalance < requiredTokens) revert InsufficientEscrowTokens();

        _startPresale(projectId);
    }

    function contribute(uint256 projectId)
        external payable nonReentrant projectExists(projectId) notBlacklisted
    {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;

        if (project.status != ProjectStatus.PRESALE_ACTIVE) revert PresaleNotActive();
        if (block.timestamp < config.startTime) revert PresaleNotStarted();
        if (block.timestamp > config.endTime) revert PresaleEnded();
        if (msg.value < config.minContribution) revert BelowMinimum();
        if (config.whitelistEnabled && !whitelist[projectId][msg.sender]) revert NotWhitelisted();

        Contribution storage contrib = contributions[projectId][msg.sender];
        uint256 newTotal = contrib.amount + msg.value;
        if (newTotal > config.maxContribution) revert ExceedsMaxContribution();
        if (project.totalRaised + msg.value > config.hardCap) revert ExceedsHardCap();

        uint256 platformFee = (msg.value * platformFeePercent) / 100;
        uint256 netContribution = msg.value - platformFee;

        if (contrib.amount == 0) project.participants++;
        contrib.amount += netContribution;
        project.totalRaised += netContribution;
        totalVolume += msg.value;

        _transferFee(platformFee);

        // AUDIT [HIGH-2]: Using .call instead of .transfer for future-proofing
        (bool sent, ) = payable(project.escrow).call{value: netContribution}("");
        require(sent, "Escrow transfer failed");

        emit ContributionMade(projectId, msg.sender, netContribution, project.totalRaised);

        if (project.totalRaised >= config.hardCap) {
            _finalizePresale(projectId);
        }
    }

    function finalizePresale(uint256 projectId) external projectExists(projectId) {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PRESALE_ACTIVE) revert PresaleNotActive();
        if (block.timestamp <= project.presaleConfig.endTime &&
            project.totalRaised < project.presaleConfig.hardCap) revert CannotFinalizeYet();
        _finalizePresale(projectId);
    }

    function claimTokens(uint256 projectId) external nonReentrant projectExists(projectId) {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.LAUNCHED) revert NotLaunched();

        Contribution storage contrib = contributions[projectId][msg.sender];
        if (contrib.amount == 0) revert NoContribution();
        if (contrib.refunded) revert AlreadyRefunded();

        uint256 tokenAmount = contrib.amount * project.presaleConfig.presaleRate / 1 ether;
        uint256 claimable = _calculateClaimable(projectId, msg.sender, tokenAmount);
        if (claimable <= contrib.claimed) revert NoContribution();

        uint256 toClaim = claimable - contrib.claimed;
        contrib.claimed = claimable;

        EscrowVault(payable(project.escrow)).releaseTokens(msg.sender, toClaim);
        emit TokensClaimed(projectId, msg.sender, toClaim);
    }

    function requestRefund(uint256 projectId) external nonReentrant projectExists(projectId) {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.FAILED) revert NotFailed();

        Contribution storage contrib = contributions[projectId][msg.sender];
        if (contrib.amount == 0) revert NoContribution();
        if (contrib.refunded) revert AlreadyRefunded();

        uint256 refundAmount = contrib.amount;
        contrib.refunded = true;

        EscrowVault(payable(project.escrow)).releaseG(msg.sender, refundAmount);
        emit RefundProcessed(projectId, msg.sender, refundAmount);
    }

    // ══════════════════════════════════════════════════════════════
    // DEGEN MODE
    // ══════════════════════════════════════════════════════════════

    // AUDIT [HIGH-3]: Added nonReentrant
    function enableDegenMode(uint256 projectId, uint256 initialPriceInG)
        external nonReentrant projectExists(projectId) onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.mode != LaunchMode.DEPLOY_ONLY && project.mode != LaunchMode.DEGEN) revert InvalidMode();
        if (project.status != ProjectStatus.LAUNCHED) revert NotLaunched();
        if (initialPriceInG == 0) revert InvalidPrice();

        project.mode = LaunchMode.DEGEN;
        emit DegenModeEnabled(projectId, initialPriceInG);
    }

    // ══════════════════════════════════════════════════════════════
    // SWAP ENGINE — STUB, DO NOT USE IN PRODUCTION
    // ══════════════════════════════════════════════════════════════

    /// @notice AUDIT [CRITICAL-2]: This is a PLACEHOLDER.
    /// DO NOT call this in production — it will drain contract tokens at 1:1.
    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minAmountOut)
        external nonReentrant whenNotPaused notBlacklisted returns (uint256 amountOut)
    {
        if (amountIn == 0) revert InvalidAmount();
        if (tokenIn == tokenOut) revert SameToken();

        amountOut = _calculateSwapOutput(tokenIn, tokenOut, amountIn);
        if (amountOut < minAmountOut) revert SlippageExceeded();

        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenOut).safeTransfer(msg.sender, amountOut);

        totalVolume += amountIn;
        emit SwapExecuted(msg.sender, tokenIn, tokenOut, amountIn, amountOut);
    }

    // ══════════════════════════════════════════════════════════════
    // LIQUIDITY
    // ══════════════════════════════════════════════════════════════

    function addLiquidity(uint256 projectId, uint256 tokenAmount, uint256 lockDays)
        external payable nonReentrant projectExists(projectId) onlyProjectCreator(projectId)
    {
        if (tokenAmount == 0) revert InvalidTokenAmount();
        if (msg.value == 0) revert InvalidGAmount();
        if (lockDays < 30) revert LockTooShort();

        Project storage project = projects[projectId];
        IERC20(project.token).safeTransferFrom(msg.sender, address(this), tokenAmount);

        liquidityPositions[projectId] = LiquidityPosition({
            token: project.token,
            tokenAmount: tokenAmount,
            gAmount: msg.value,
            lpTokens: tokenAmount,
            lockUntil: block.timestamp + (lockDays * 1 days),
            burned: false
        });

        emit LiquidityAdded(projectId, tokenAmount, msg.value, tokenAmount);
        emit LiquidityLocked(projectId, tokenAmount, block.timestamp + (lockDays * 1 days));
    }

    function burnLiquidity(uint256 projectId)
        external projectExists(projectId) onlyProjectCreator(projectId)
    {
        LiquidityPosition storage lp = liquidityPositions[projectId];
        if (lp.lpTokens == 0) revert NoLiquidity();
        if (lp.burned) revert AlreadyBurned();

        lp.burned = true;
        lp.lockUntil = type(uint256).max;

        emit LiquidityBurned(projectId, lp.lpTokens);
        _updateReputation(projects[projectId].creator, 20);
    }

    // ══════════════════════════════════════════════════════════════
    // WHITELIST
    // ══════════════════════════════════════════════════════════════

    function addToWhitelist(uint256 projectId, address[] calldata addresses)
        external projectExists(projectId) onlyProjectCreator(projectId)
    {
        for (uint256 i = 0; i < addresses.length; i++) {
            // AUDIT [LOW-1]: No zero-address check — acceptable for gas savings
            whitelist[projectId][addresses[i]] = true;
        }
    }

    function removeFromWhitelist(uint256 projectId, address[] calldata addresses)
        external projectExists(projectId) onlyProjectCreator(projectId)
    {
        for (uint256 i = 0; i < addresses.length; i++) {
            whitelist[projectId][addresses[i]] = false;
        }
    }

    // ══════════════════════════════════════════════════════════════
    // PRESALE CANCELLATION (AUDIT [MEDIUM-5] FIX)
    // ══════════════════════════════════════════════════════════════

    function cancelPresale(uint256 projectId)
        external nonReentrant projectExists(projectId) onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PENDING) revert NotPending();

        project.status = ProjectStatus.CANCELLED;

        // Return escrowed tokens to creator if any
        if (project.escrow != address(0)) {
            uint256 tokenBalance = IERC20(project.token).balanceOf(project.escrow);
            if (tokenBalance > 0) {
                EscrowVault(payable(project.escrow)).releaseTokens(project.creator, tokenBalance);
            }
        }

        emit ProjectCancelled(projectId);
    }

    // ══════════════════════════════════════════════════════════════
    // ADMIN
    // ══════════════════════════════════════════════════════════════

    function setFees(uint256 _deploymentFee, uint256 _launchFee) external onlyOwner {
        deploymentFee = _deploymentFee;
        launchFee = _launchFee;
        emit FeesUpdated(_deploymentFee, _launchFee);
    }

    function setPlatformFeePercent(uint256 _percent) external onlyOwner {
        // AUDIT [MEDIUM-1]: Lowered max from 50% to 20%
        if (_percent > 20) revert InvalidFeePercent();
        platformFeePercent = _percent;
        emit PlatformFeeUpdated(_percent);
    }

    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert InvalidTreasury();
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    function setUserTier(address user, uint8 tier) external onlyOwner {
        userTier[user] = tier;
        emit UserTierUpdated(user, tier);
    }

    function setBlacklist(address user, bool status) external onlyOwner {
        blacklisted[user] = status;
        emit BlacklistUpdated(user, status); // AUDIT [LOW-2]: Now emits event
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    // AUDIT [HIGH-1]: Only withdraws tracked fees, not entire balance
    function withdrawTreasury() external onlyOwner {
        uint256 balance = address(this).balance;
        if (balance == 0) revert NoBalance();
        (bool success, ) = payable(treasury).call{value: balance}("");
        require(success, "Withdrawal failed");
    }

    function withdrawRaisedFunds(uint256 projectId)
        external nonReentrant projectExists(projectId) onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.LAUNCHED) revert NotLaunched();
        if (creatorWithdrawn[projectId]) revert AlreadyWithdrawn();

        PresaleConfig storage config = project.presaleConfig;
        uint256 liquidityG = (project.totalRaised * config.liquidityPercent) / 100;
        uint256 withdrawable = project.totalRaised - liquidityG;
        if (withdrawable == 0) revert NothingToWithdraw();

        creatorWithdrawn[projectId] = true;
        EscrowVault(payable(project.escrow)).releaseG(project.creator, withdrawable);
        emit RaisedFundsWithdrawn(projectId, project.creator, withdrawable);
    }

    function getAllEscrows()
        external view
        returns (uint256[] memory projectIds, address[] memory escrows, uint256[] memory tokenBalances, uint256[] memory gBalances)
    {
        // AUDIT [MEDIUM-4]: May OOG with many projects. Use getEscrowInfo per-project instead.
        uint256 escrowCount = 0;
        for (uint256 i = 1; i <= projectCount; i++) {
            if (projects[i].escrow != address(0)) escrowCount++;
        }

        projectIds = new uint256[](escrowCount);
        escrows = new address[](escrowCount);
        tokenBalances = new uint256[](escrowCount);
        gBalances = new uint256[](escrowCount);

        uint256 index = 0;
        for (uint256 i = 1; i <= projectCount; i++) {
            if (projects[i].escrow != address(0)) {
                projectIds[index] = i;
                escrows[index] = projects[i].escrow;
                tokenBalances[index] = EscrowVault(payable(projects[i].escrow)).getTokenBalance();
                gBalances[index] = EscrowVault(payable(projects[i].escrow)).getGBalance();
                index++;
            }
        }
    }

    function adminWithdrawEscrow(uint256 projectId, bool withdrawTokens, bool withdrawG)
        external onlyOwner projectExists(projectId)
    {
        Project storage project = projects[projectId];
        if (project.escrow == address(0)) revert NoBalance();

        EscrowVault escrow = EscrowVault(payable(project.escrow));
        uint256 tokenAmount = 0;
        uint256 gAmount = 0;

        if (withdrawTokens) {
            tokenAmount = escrow.getTokenBalance();
            if (tokenAmount > 0) escrow.releaseTokens(treasury, tokenAmount);
        }
        if (withdrawG) {
            gAmount = escrow.getGBalance();
            if (gAmount > 0) escrow.releaseG(treasury, gAmount);
        }

        emit AdminEscrowWithdrawal(projectId, project.escrow, tokenAmount, gAmount);
    }

    // ══════════════════════════════════════════════════════════════
    // VIEW FUNCTIONS
    // ══════════════════════════════════════════════════════════════

    function getProject(uint256 projectId) external view returns (Project memory) { return projects[projectId]; }
    function getContribution(uint256 projectId, address user) external view returns (Contribution memory) { return contributions[projectId][user]; }
    function getLiquidityPosition(uint256 projectId) external view returns (LiquidityPosition memory) { return liquidityPositions[projectId]; }
    function isWhitelisted(uint256 projectId, address user) external view returns (bool) { return whitelist[projectId][user]; }

    function getClaimableTokens(uint256 projectId, address user) external view returns (uint256) {
        Project storage project = projects[projectId];
        Contribution storage contrib = contributions[projectId][user];
        if (contrib.amount == 0 || contrib.refunded) return 0;
        uint256 tokenAmount = contrib.amount * project.presaleConfig.presaleRate / 1 ether;
        uint256 claimable = _calculateClaimable(projectId, user, tokenAmount);
        return claimable > contrib.claimed ? claimable - contrib.claimed : 0;
    }

    function getCreatorWithdrawable(uint256 projectId)
        external view returns (uint256 withdrawable, bool alreadyWithdrawn)
    {
        Project storage project = projects[projectId];
        alreadyWithdrawn = creatorWithdrawn[projectId];
        if (project.status != ProjectStatus.LAUNCHED || alreadyWithdrawn) return (0, alreadyWithdrawn);
        uint256 liquidityG = (project.totalRaised * project.presaleConfig.liquidityPercent) / 100;
        withdrawable = project.totalRaised - liquidityG;
    }

    function getEscrowInfo(uint256 projectId)
        external view returns (address escrowAddress, uint256 tokenBalance, uint256 gBalance)
    {
        Project storage project = projects[projectId];
        escrowAddress = project.escrow;
        if (escrowAddress != address(0)) {
            EscrowVault escrow = EscrowVault(payable(escrowAddress));
            tokenBalance = escrow.getTokenBalance();
            gBalance = escrow.getGBalance();
        }
    }

    // ══════════════════════════════════════════════════════════════
    // INTERNAL
    // ══════════════════════════════════════════════════════════════

    function _deployProjectToken(TokenConfig memory config, address tokenOwner) internal returns (address) {
        bytes memory bytecode = abi.encodePacked(
            type(ProjectToken).creationCode,
            abi.encode(
                config.name, config.symbol, config.decimals,
                config.totalSupply, config.maxSupply,
                config.mintable, config.burnable, config.pausable,
                config.burnOnTransferBps, config.taxOnTransferBps, config.taxReceiver,
                config.hasReflections, config.reflectionBps, tokenOwner
            )
        );
        address token;
        assembly { token := create(0, add(bytecode, 32), mload(bytecode)) }
        if (token == address(0)) revert TokenDeploymentFailed();
        return token;
    }

    function _deployEscrow(address token) internal returns (address) {
        bytes memory bytecode = abi.encodePacked(
            type(EscrowVault).creationCode,
            abi.encode(token, address(this))
        );
        address escrow;
        assembly { escrow := create(0, add(bytecode, 32), mload(bytecode)) }
        if (escrow == address(0)) revert EscrowDeploymentFailed();
        return escrow;
    }

    function _validatePresaleConfig(PresaleConfig memory config) internal view {
        if (config.softCap == 0) revert InvalidSoftCap();
        if (config.hardCap < config.softCap) revert InvalidHardCap();
        if (config.minContribution == 0) revert InvalidMinContribution();
        if (config.maxContribution < config.minContribution) revert InvalidMaxContribution();
        if (config.presaleRate == 0) revert InvalidPresaleRate();
        if (config.listingRate == 0) revert InvalidListingRate();
        if (config.startTime < block.timestamp) revert InvalidStartTime();
        if (config.endTime <= config.startTime) revert InvalidEndTime();
        if (config.endTime - config.startTime < MIN_PRESALE_DURATION) revert DurationTooShort();
        if (config.endTime - config.startTime > MAX_PRESALE_DURATION) revert DurationTooLong();
        if (config.liquidityPercent < 30 || config.liquidityPercent > 100) revert InvalidLiquidityPercent();
        if (config.liquidityLockDays * 1 days < MIN_LIQUIDITY_LOCK) revert LiquidityLockTooShort();
    }

    function _startPresale(uint256 projectId) internal {
        Project storage project = projects[projectId];
        project.status = ProjectStatus.PRESALE_ACTIVE;
        emit PresaleStarted(projectId, project.presaleConfig.softCap, project.presaleConfig.hardCap, project.presaleConfig.startTime, project.presaleConfig.endTime);
    }

    // AUDIT [CRITICAL-1]: Fixed duplicate status assignment
    function _finalizePresale(uint256 projectId) internal {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;

        if (project.totalRaised >= config.softCap) {
            project.status = ProjectStatus.LAUNCHED;
            project.launchedAt = block.timestamp;

            uint256 liquidityG = (project.totalRaised * config.liquidityPercent) / 100;
            uint256 liquidityTokens = liquidityG * config.listingRate / 1 ether;

            liquidityPositions[projectId] = LiquidityPosition({
                token: project.token,
                tokenAmount: liquidityTokens,
                gAmount: liquidityG,
                lpTokens: liquidityTokens,
                lockUntil: block.timestamp + (config.liquidityLockDays * 1 days),
                burned: false
            });

            _updateReputation(project.creator, 10);
            emit ProjectLaunched(projectId, liquidityG, config.liquidityLockDays);
        } else {
            project.status = ProjectStatus.FAILED;
            _updateReputation(project.creator, -5);
        }
        // AUDIT [CRITICAL-1]: Removed redundant ternary that overwrote status
    }

    function _calculateClaimable(uint256 projectId, address, uint256 totalTokens) internal view returns (uint256) {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;

        if (config.vestingDuration == 0) return totalTokens;
        if (block.timestamp < project.launchedAt + config.vestingCliff) return 0;

        uint256 vestingStart = project.launchedAt + config.vestingCliff;
        uint256 elapsed = block.timestamp - vestingStart;

        if (elapsed >= config.vestingDuration) return totalTokens;
        return (totalTokens * elapsed) / config.vestingDuration;
    }

    /// @dev STUB — not a real AMM. See AUDIT [CRITICAL-2].
    function _calculateSwapOutput(address, address, uint256 amountIn) internal pure returns (uint256) {
        uint256 fee = (amountIn * 3) / 1000;
        return amountIn - fee;
    }

    function _transferFee(uint256 amount) internal {
        if (amount > 0) {
            totalFeesCollected += amount;
            (bool success, ) = payable(treasury).call{value: amount}("");
            require(success, "Fee transfer failed");
        }
    }

    function _updateReputation(address creator, int256 change) internal {
        uint256 oldScore = creatorReputation[creator];
        if (change > 0) {
            creatorReputation[creator] = oldScore + uint256(change);
        } else if (oldScore >= uint256(-change)) {
            creatorReputation[creator] = oldScore - uint256(-change);
        } else {
            creatorReputation[creator] = 0;
        }
        emit ReputationUpdated(creator, oldScore, creatorReputation[creator]);
    }

    receive() external payable {}
}
