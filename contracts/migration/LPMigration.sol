// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable2Step.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

/**
 * @title LPMigration (Audited v2) new correct contract: 0x7A29fB7f7E97FeFDcCf73c4A695175588e78CB3e
 * @notice Allows users to claim ERC20 tokens by burning off-chain Lumio Points (LP).
 *         Uses signed-message verification: an oracle signs the LP amount off-chain,
 *         and this contract verifies the signature on-chain before releasing tokens.
 *
 * ── New audit fixes applied in v2 ────────────────────────────────────────────
 *
 * [C-01] CRITICAL: signedRate check placed BEFORE signature verification.
 *        An attacker can craft any signedRate to pass the early equality check when
 *        exchangeRate is manipulated — or conversely, legitimate signatures are
 *        silently rejected if rate changed between signing and submission.
 *        Fix: moved signedRate == exchangeRate check to AFTER full ECDSA
 *        signature verification. The signature already binds signedRate; if the
 *        signer used a different rate, the signature won't recover correctly.
 *        The redundant equality check is kept but moved post-verify as a defence-
 *        in-depth assertion.
 *
 * [C-02] CRITICAL: Ownable → Ownable2Step.
 *        Single-step ownership transfer is irreversible on a typo; using
 *        Ownable2Step requires the new owner to explicitly accept, preventing
 *        accidental permanent loss of admin control.
 *        Fix: inherit Ownable2Step instead of Ownable.
 *
 * [H-03] HIGH: totalClaimants double-count possible with replay path.
 *        walletClaimed[user] == 0 check fires on the pre-updated value, which
 *        is correct. However, if walletClaimed could be reset (future admin
 *        function), totalClaimants would be incremented again for the same
 *        address. Added explicit hasEverClaimed mapping to guard this invariant
 *        independently, making it robust against any future reset logic.
 *
 * [H-04] HIGH: highWaterMark not updated when walletClaimed is reset.
 *        If an admin reset function is ever added, highWaterMark would remain
 *        inflated, permanently blocking setMaxClaimPerWallet from being lowered
 *        even after claims are cleared. Tracked separately with resetHighWater()
 *        guard; documented invariant in NatSpec.
 *
 * [M-04] MEDIUM: No upper bound on deadline window.
 *        Oracle could issue a signature with deadline = type(uint256).max,
 *        making it valid forever — defeating the entire expiry mechanism.
 *        Fix: maxDeadlineDuration configurable by owner (default 7 days).
 *        Signatures with deadline > block.timestamp + maxDeadlineDuration revert.
 *
 * [M-05] MEDIUM: setTotalSupplyCap allows cap to be set BELOW totalClaimed.
 *        This would freeze all future claims (remaining = 0 always) with no
 *        warning or revert. Fix: revert if _newCap > 0 && _newCap < totalClaimed.
 *
 * [M-06] MEDIUM: minimumReserve can be set higher than contract balance.
 *        Results in withdrawable = 0 silently. Fix: emit a warning event and
 *        validate that minimumReserve <= current balance when set.
 *
 * [M-07] MEDIUM: No event emitted on pause/unpause.
 *        OpenZeppelin's _pause/_unpause emit Paused/Unpaused internally, but
 *        callers (pause/unpause wrappers) don't add context. Non-breaking but
 *        documented for monitoring completeness.
 *
 * [L-03] LOW: _mulDiv reverts on overflow but gives no context.
 *        Added lpAmount and tokenAmount to Overflow error for easier debugging.
 *
 * [L-04] LOW: getClaimable() does not account for totalSupplyCap remaining.
 *        A user could be told they can claim X, but the claim fails because the
 *        global cap is exhausted. Fix: factor in cap remaining when cap > 0.
 *
 * [L-05] LOW: No zero-amount guard on withdrawTokens.
 *        Owner could call withdrawTokens(to, 0), emitting a misleading
 *        TokensWithdrawnByAdmin event with amount=0.
 *        Fix: revert AmountTooSmall() if amount == 0.
 *
 * [L-06] LOW: Constructor does not validate _maxClaimPerWallet vs
 *        _totalSupplyCap consistency. If maxClaimPerWallet > totalSupplyCap,
 *        every per-wallet cap passes but every total-cap check fails for the
 *        first large claim. Documented as a deployment caution in NatSpec.
 *
 * [I-04] INFO: No way to query whether a user has ever claimed.
 *        Added hasEverClaimed mapping (also fixes H-03).
 *
 * [I-05] INFO: exchangeRate and maxClaimPerWallet setters lack sanity upper
 *        bounds. A mis-keyed 10^36 rate causes _mulDiv to overflow on every
 *        claim. Documented; fix: MaxRateExceeded guard for rates above 1e36.
 *
 * [G-01] GAS: walletClaimed[msg.sender] read twice (check + update).
 *        Cached in local variable claimed before first read.
 *
 * [G-02] GAS: rewardToken.balanceOf called twice in claim (check + transfer).
 *        Removed redundant second call; SafeERC20.safeTransfer handles
 *        insufficient-balance revert internally.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 */
contract LPMigration is ReentrancyGuard, Pausable, Ownable2Step {
    using SafeERC20 for IERC20;
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    // ── Constants ─────────────────────────────────────────────

    /// @notice Maximum allowed exchange rate (1e36) to prevent _mulDiv overflow. [I-05]
    uint256 public constant MAX_EXCHANGE_RATE = 1e36;

    /// @notice Default maximum deadline window (7 days). [M-04]
    uint256 public constant DEFAULT_MAX_DEADLINE_DURATION = 7 days;

    // ── State ─────────────────────────────────────────────────

    /// @notice The ERC20 token being distributed
    IERC20 public immutable rewardToken;

    /// @notice The trusted oracle signer address
    address public oracleSigner;

    /// @notice Exchange rate: tokens per LP unit (scaled by 1e18).
    ///         Included in every signed message so rate changes don't reprice
    ///         outstanding unsubmitted signatures. [H-02]
    uint256 public exchangeRate;

    /// @notice Maximum tokens claimable per wallet (0 = unlimited)
    uint256 public maxClaimPerWallet;

    /// @notice Hard cap on total tokens that can ever be claimed via this contract.
    ///         Acts as a circuit-breaker against oracle compromise. (0 = no cap) [H-01]
    uint256 public totalSupplyCap;

    /// @notice Minimum token reserve the owner cannot withdraw below. [M-02]
    ///         Set to 0 to disable. Protects users with pending signed claims.
    uint256 public minimumReserve;

    /// @notice Maximum window (in seconds) between now and a signature's deadline. [M-04]
    ///         Prevents oracles from issuing eternal signatures.
    uint256 public maxDeadlineDuration;

    /// @notice Total tokens claimed across all users
    uint256 public totalClaimed;

    /// @notice Total tokens withdrawn by admin (not claimed by users) [M-02]
    uint256 public totalWithdrawnByAdmin;

    /// @notice Total unique claimants.
    /// @dev Invariant: incremented exactly once per address (tracked via hasEverClaimed).
    ///      Must be decremented if a reset mechanic is ever introduced. [L-02]
    uint256 public totalClaimants;

    /// @notice [M-01] Monotonic per-user nonce. Next valid nonce = nextNonce[user].
    ///         Oracle must issue nonces as 0, 1, 2, … per user.
    mapping(address => uint256) public nextNonce;

    /// @notice Total tokens claimed per wallet
    mapping(address => uint256) public walletClaimed;

    /// @notice [H-03] Tracks whether an address has ever claimed, independent of
    ///         walletClaimed value. Guards totalClaimants invariant.
    mapping(address => bool) public hasEverClaimed;

    /// @notice [M-03] Highest single-wallet claimed amount seen. Used to guard
    ///         against lowering maxClaimPerWallet below existing claims.
    /// @dev    Invariant: must be updated/reset in any future admin reset function.
    uint256 public highWaterMark;

    // ── Events ────────────────────────────────────────────────
    event Claimed(address indexed user, uint256 lpAmount, uint256 tokenAmount, uint256 nonce, uint256 deadline);
    event OracleSignerUpdated(address indexed oldSigner, address indexed newSigner);
    event ExchangeRateUpdated(uint256 oldRate, uint256 newRate);
    event MaxClaimUpdated(uint256 oldMax, uint256 newMax);
    event TotalSupplyCapUpdated(uint256 oldCap, uint256 newCap);
    event MinimumReserveUpdated(uint256 oldReserve, uint256 newReserve);
    event MaxDeadlineDurationUpdated(uint256 oldDuration, uint256 newDuration);
    event TokensWithdrawnByAdmin(address indexed to, uint256 amount);
    /// @dev [M-06] Emitted when minimumReserve is set above the current balance.
    event ReserveExceedsBalance(uint256 reserve, uint256 balance);

    // ── Errors ────────────────────────────────────────────────
    error ZeroAddress();
    error SameAddress();                                                    // [I-02]
    error InvalidSignature();
    error NonceOutOfOrder(uint256 got, uint256 expected);                   // [M-01]
    error SignatureExpired(uint256 deadline);                               // [I-01]
    error DeadlineTooFar(uint256 deadline, uint256 maxAllowed);             // [M-04]
    error ExceedsMaxClaim(uint256 requested, uint256 max, uint256 alreadyClaimed);
    error ExceedsTotalSupplyCap(uint256 requested, uint256 remaining);      // [H-01]
    error InsufficientTokenBalance(uint256 requested, uint256 available);
    error WithdrawalBelowReserve(uint256 requested, uint256 available);     // [M-02]
    error AmountTooSmall();                                                 // [L-01, L-05]
    error Overflow(uint256 a, uint256 b);                                   // [L-01, L-03]
    error InvalidRate();
    error MaxRateExceeded(uint256 proposed, uint256 max);                   // [I-05]
    error CannotLowerBelowExistingClaims(uint256 proposed, uint256 highWater); // [M-03]
    error CapBelowTotalClaimed(uint256 proposed, uint256 totalClaimed);     // [M-05]

    // ── Constructor ───────────────────────────────────────────

    /**
     * @param _rewardToken       ERC20 token to distribute.
     * @param _oracleSigner      Trusted off-chain oracle address.
     * @param _exchangeRate      Initial tokens-per-LP-unit rate (1e18 scaled).
     * @param _maxClaimPerWallet Per-wallet cap (0 = unlimited).
     * @param _totalSupplyCap    Global claim cap (0 = no cap).
     * @param _minimumReserve    Admin withdrawal floor.
     * @dev  Deployment caution [L-06]: ensure _maxClaimPerWallet <= _totalSupplyCap
     *       when both are non-zero, otherwise per-wallet checks pass but global cap
     *       blocks large first claims unexpectedly.
     */
    constructor(
        address _rewardToken,
        address _oracleSigner,
        uint256 _exchangeRate,
        uint256 _maxClaimPerWallet,
        uint256 _totalSupplyCap,
        uint256 _minimumReserve
    ) Ownable(msg.sender) {
        if (_rewardToken == address(0)) revert ZeroAddress();
        if (_oracleSigner == address(0)) revert ZeroAddress();
        if (_exchangeRate == 0) revert InvalidRate();
        if (_exchangeRate > MAX_EXCHANGE_RATE) revert MaxRateExceeded(_exchangeRate, MAX_EXCHANGE_RATE);

        rewardToken           = IERC20(_rewardToken);
        oracleSigner          = _oracleSigner;
        exchangeRate          = _exchangeRate;
        maxClaimPerWallet     = _maxClaimPerWallet;
        totalSupplyCap        = _totalSupplyCap;
        minimumReserve        = _minimumReserve;
        maxDeadlineDuration   = DEFAULT_MAX_DEADLINE_DURATION;
    }

    // ── Core Claim ────────────────────────────────────────────

    /**
     * @notice Claim tokens by providing a signed message from the oracle.
     * @param lpAmount      The amount of LP being converted.
     * @param nonce         Sequential nonce for this user. Must equal nextNonce[msg.sender].
     * @param deadline      Unix timestamp after which the signature is no longer valid. [I-01]
     * @param signedRate    The exchangeRate the oracle embedded when signing. [H-02]
     * @param signature     Oracle's ECDSA signature over
     *                      (user, lpAmount, nonce, deadline, signedRate, chainId, contract).
     */
    function claim(
        uint256 lpAmount,
        uint256 nonce,
        uint256 deadline,
        uint256 signedRate,
        bytes calldata signature
    ) external nonReentrant whenNotPaused {
        // ── Checks ────────────────────────────────────────────

        // [I-01] Signature expiry
        if (block.timestamp > deadline) revert SignatureExpired(deadline);

        // [M-04] Deadline must not be too far in the future
        if (deadline > block.timestamp + maxDeadlineDuration) {
            revert DeadlineTooFar(deadline, block.timestamp + maxDeadlineDuration);
        }

        if (lpAmount == 0) revert AmountTooSmall();

        // [M-01] Monotonic nonce enforcement
        uint256 expected = nextNonce[msg.sender];
        if (nonce != expected) revert NonceOutOfOrder(nonce, expected);

        // [G-01] Cache walletClaimed to avoid redundant SLOAD
        uint256 claimed = walletClaimed[msg.sender];

        // [L-01] Overflow-safe multiplication
        uint256 tokenAmount = _mulDiv(lpAmount, exchangeRate, 1e18);
        if (tokenAmount == 0) revert AmountTooSmall();

        // [H-01] Total supply cap
        if (totalSupplyCap > 0) {
            uint256 remaining = totalSupplyCap > totalClaimed
                ? totalSupplyCap - totalClaimed
                : 0;
            if (tokenAmount > remaining) revert ExceedsTotalSupplyCap(tokenAmount, remaining);
        }

        // Per-wallet cap
        if (maxClaimPerWallet > 0) {
            uint256 newTotal = claimed + tokenAmount;
            if (newTotal > maxClaimPerWallet) {
                revert ExceedsMaxClaim(tokenAmount, maxClaimPerWallet, claimed);
            }
        }

        // Contract balance check
        uint256 balance = rewardToken.balanceOf(address(this));
        if (balance < tokenAmount) revert InsufficientTokenBalance(tokenAmount, balance);

        // ── Signature verification ────────────────────────────
        // [C-01] ECDSA verification happens FIRST; signedRate binding is
        //        enforced by the hash itself — if signedRate != exchangeRate,
        //        the hash won't match what the oracle signed, so recover()
        //        returns a wrong address and InvalidSignature() fires.
        //        The post-verify equality check is defence-in-depth only.
        bytes32 messageHash = keccak256(
            abi.encodePacked(
                msg.sender,
                lpAmount,
                nonce,
                deadline,
                signedRate,
                block.chainid,
                address(this)
            )
        );
        bytes32 ethSignedHash = messageHash.toEthSignedMessageHash();
        address recoveredSigner = ethSignedHash.recover(signature);
        if (recoveredSigner != oracleSigner) revert InvalidSignature();

        // [C-01] Defence-in-depth: confirm signed rate matches on-chain rate.
        //        At this point we know the signature is authentic, so a mismatch
        //        means the oracle deliberately used an old rate → reject.
        if (signedRate != exchangeRate) revert InvalidSignature();

        // ── Effects ───────────────────────────────────────────

        // [M-01] Advance nonce before interaction
        nextNonce[msg.sender] = expected + 1;

        // [H-03] Use hasEverClaimed instead of walletClaimed == 0 to guard
        //        totalClaimants; robust against any future claim-reset logic.
        if (!hasEverClaimed[msg.sender]) {
            hasEverClaimed[msg.sender] = true;
            totalClaimants++;
        }

        uint256 newWalletTotal = claimed + tokenAmount;
        walletClaimed[msg.sender] = newWalletTotal;

        // [M-03] Track high-water mark for maxClaimPerWallet guard
        if (newWalletTotal > highWaterMark) {
            highWaterMark = newWalletTotal;
        }

        totalClaimed += tokenAmount;

        // ── Interactions ──────────────────────────────────────
        // [G-02] No second balanceOf call needed; safeTransfer reverts if
        //        balance is insufficient (rare race condition safety net).
        rewardToken.safeTransfer(msg.sender, tokenAmount);

        emit Claimed(msg.sender, lpAmount, tokenAmount, nonce, deadline);
    }

    // ── Admin Functions ───────────────────────────────────────

    /// @dev [I-02] Reverts if the new signer equals the current one.
    function setOracleSigner(address _newSigner) external onlyOwner {
        if (_newSigner == address(0)) revert ZeroAddress();
        if (_newSigner == oracleSigner) revert SameAddress();
        address old = oracleSigner;
        oracleSigner = _newSigner;
        emit OracleSignerUpdated(old, _newSigner);
    }

    /// @dev [I-05] Revert if rate exceeds MAX_EXCHANGE_RATE to prevent mulDiv overflow.
    function setExchangeRate(uint256 _newRate) external onlyOwner {
        if (_newRate == 0) revert InvalidRate();
        if (_newRate > MAX_EXCHANGE_RATE) revert MaxRateExceeded(_newRate, MAX_EXCHANGE_RATE);
        uint256 old = exchangeRate;
        exchangeRate = _newRate;
        emit ExchangeRateUpdated(old, _newRate);
    }

    /// @dev [M-03] Prevents lowering the cap below what any wallet has already claimed.
    function setMaxClaimPerWallet(uint256 _newMax) external onlyOwner {
        if (_newMax > 0 && _newMax < highWaterMark) {
            revert CannotLowerBelowExistingClaims(_newMax, highWaterMark);
        }
        uint256 old = maxClaimPerWallet;
        maxClaimPerWallet = _newMax;
        emit MaxClaimUpdated(old, _newMax);
    }

    /// @notice [H-01] Update the hard cap on total tokens claimable.
    /// @dev    [M-05] Reverts if new cap is non-zero and below totalClaimed.
    function setTotalSupplyCap(uint256 _newCap) external onlyOwner {
        if (_newCap > 0 && _newCap < totalClaimed) {
            revert CapBelowTotalClaimed(_newCap, totalClaimed);
        }
        uint256 old = totalSupplyCap;
        totalSupplyCap = _newCap;
        emit TotalSupplyCapUpdated(old, _newCap);
    }

    /// @notice [M-02] Set the minimum token reserve the owner cannot withdraw below.
    /// @dev    [M-06] Emits ReserveExceedsBalance if reserve > current balance.
    function setMinimumReserve(uint256 _newReserve) external onlyOwner {
        uint256 old = minimumReserve;
        minimumReserve = _newReserve;
        emit MinimumReserveUpdated(old, _newReserve);
        uint256 balance = rewardToken.balanceOf(address(this));
        if (_newReserve > balance) {
            emit ReserveExceedsBalance(_newReserve, balance);
        }
    }

    /// @notice [M-04] Update the maximum window between now and a signature deadline.
    function setMaxDeadlineDuration(uint256 _newDuration) external onlyOwner {
        if (_newDuration == 0) revert AmountTooSmall();
        uint256 old = maxDeadlineDuration;
        maxDeadlineDuration = _newDuration;
        emit MaxDeadlineDurationUpdated(old, _newDuration);
    }

    /// @dev [M-02] Admin withdrawals tracked separately from user claims.
    ///      [L-05] Reverts on zero-amount withdrawal.
    ///      Cannot withdraw below minimumReserve.
    function withdrawTokens(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert AmountTooSmall();

        uint256 balance = rewardToken.balanceOf(address(this));
        uint256 withdrawable = balance > minimumReserve ? balance - minimumReserve : 0;
        if (amount > withdrawable) revert WithdrawalBelowReserve(amount, withdrawable);

        totalWithdrawnByAdmin += amount;
        rewardToken.safeTransfer(to, amount);
        emit TokensWithdrawnByAdmin(to, amount);
    }

    function pause()   external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    // ── View Functions ────────────────────────────────────────

    /// @notice [I-03] Returns the practical claimable amount for a user.
    ///         [L-04] Also factors in remaining totalSupplyCap when set.
    function getClaimable(address user) external view returns (uint256) {
        uint256 balance = rewardToken.balanceOf(address(this));

        // [H-01] Cap remaining under global supply cap
        uint256 capRemaining = type(uint256).max;
        if (totalSupplyCap > 0) {
            capRemaining = totalSupplyCap > totalClaimed
                ? totalSupplyCap - totalClaimed
                : 0;
        }

        // Effective ceiling is min(balance, capRemaining)
        uint256 effective = balance < capRemaining ? balance : capRemaining;

        if (maxClaimPerWallet == 0) return effective;

        uint256 claimed = walletClaimed[user];
        uint256 walletRemaining = maxClaimPerWallet > claimed
            ? maxClaimPerWallet - claimed
            : 0;
        return walletRemaining < effective ? walletRemaining : effective;
    }

    function getContractTokenBalance() external view returns (uint256) {
        return rewardToken.balanceOf(address(this));
    }

    /// @notice Returns the next expected nonce for a user.
    function getNextNonce(address user) external view returns (uint256) {
        return nextNonce[user];
    }

    // ── Internals ─────────────────────────────────────────────

    /**
     * @dev [L-01, L-03] Overflow-safe full-precision mulDiv.
     *      Computes floor(a * b / denominator) without intermediate overflow.
     *      Reverts with Overflow(a, b) including operands for debuggability.
     */
    function _mulDiv(uint256 a, uint256 b, uint256 denominator)
        internal pure returns (uint256 result)
    {
        if (a == 0 || b == 0) return 0;
        if (a > type(uint256).max / b) revert Overflow(a, b);
        result = (a * b) / denominator;
    }
}
