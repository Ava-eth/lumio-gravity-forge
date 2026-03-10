# 🛡️ Security Audit Report — ExternalTokenLaunchpad.sol

**Contract:** `contracts/ExternalTokenLaunchpad.sol`  
**Auditor:** Manual Slither-equivalent analysis  
**Date:** 2026-03-10  
**Severity Scale:** 🔴 Critical · 🟠 High · 🟡 Medium · 🟢 Low · ℹ️ Info

---

## Summary

| Severity | Count |
|----------|-------|
| 🔴 Critical | 0 |
| 🟠 High | 0 |
| 🟡 Medium | 2 |
| 🟢 Low | 3 |
| ℹ️ Info | 4 |

**Overall Verdict: ✅ PASS** — No critical or high-severity issues found.

---

## 🟡 Medium Severity

### M-1: Fee-on-Transfer Token Compatibility

**Location:** `depositTokens()`, `claimTokens()`  
**Description:** `safeTransferFrom` is used to pull tokens from the creator, but `depositedTokens[saleId]` is incremented by the requested `amount`, not the actual received amount. If the external token has a transfer tax, the contract will believe it holds more tokens than it actually does.  
**Impact:** Claim/withdrawal reverts or underpayment to last claimers.  
**Recommendation:**  
```solidity
uint256 before = IERC20(token).balanceOf(address(this));
IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
uint256 received = IERC20(token).balanceOf(address(this)) - before;
depositedTokens[saleId] += received;
```

### M-2: Contribution Amount Tracked as Net, Max Checked Against Gross

**Location:** `contribute()`  
**Description:** The `maxContribution` check uses `contrib.amount + msg.value` (mixing net stored amounts with gross new value). After the first contribution, `contrib.amount` is net (fee deducted), but the new `msg.value` is gross. This creates a slight inconsistency where users can contribute marginally more than `maxContribution` across multiple transactions.  
**Impact:** Low economic impact but deviates from spec.  
**Recommendation:** Either track gross amounts separately or apply fee before max check consistently.

---

## 🟢 Low Severity

### L-1: Missing Zero-Amount Contribution Check

**Location:** `contribute()`  
**Description:** If `msg.value = minContribution` and `platformFeeBps = 10000` (theoretical max), the net contribution would be 0, but the participant count still increments.  
**Impact:** Negligible — fee is capped at 20% (2000 bps), so net is always ≥80%.  
**Status:** Mitigated by `MAX_PLATFORM_FEE_BPS = 2000`.

### L-2: No Upper Bound on `creationFee`

**Location:** `setFees()`  
**Description:** Owner can set `creationFee` to an arbitrarily high value. No cap enforced.  
**Impact:** Admin trust assumption — the owner could price out all users.  
**Recommendation:** Add a max cap, e.g. `if (_creationFee > 100_000 ether) revert();`

### L-3: `receive()` Accepts Arbitrary Native Transfers

**Location:** `receive()`  
**Description:** Any address can send native G to the contract outside of `contribute()`. These funds are not tracked and could be locked.  
**Impact:** Dust amounts locked; no exploit path.  
**Recommendation:** Consider removing `receive()` and relying only on `contribute()` payable.

---

## ℹ️ Informational

### I-1: Reentrancy Protection — ✅ Correct
All state-changing functions with external calls use `nonReentrant`. CEI (Checks-Effects-Interactions) pattern followed in `contribute()`.

### I-2: Access Control — ✅ Correct
- `onlyOwner` for admin functions
- `onlyCreator(saleId)` for creator-scoped functions  
- `notBlacklisted` for user-facing functions
- `emergencyFailSale` correctly restricted to owner only

### I-3: Integer Overflow — ✅ Safe
Solidity 0.8.21 has built-in overflow protection. `unchecked` blocks used only for loop increments and `saleCount++` (which would require 2^256 sales to overflow).

### I-4: Gas Optimization Opportunities
- Whitelist loops could benefit from a max-length check to prevent out-of-gas griefing.
- `_requiredTokens` reads from storage; could accept memory param in `createSale`.

---

## Checklist

| Check | Status |
|-------|--------|
| Reentrancy protection | ✅ |
| CEI pattern | ✅ |
| SafeERC20 usage | ✅ |
| Access control | ✅ |
| Integer overflow | ✅ (Solidity 0.8) |
| Fee cap enforcement | ✅ (20% max) |
| Refund path exists | ✅ (on FAILED status) |
| Emergency admin controls | ✅ |
| No selfdestruct | ✅ |
| No delegatecall | ✅ |
| No tx.origin usage | ✅ |
| Events for all state changes | ✅ |
| Gas-safe native transfer (.call) | ✅ |
| No hardcoded addresses | ✅ |

---

## Recommended Fixes Priority

1. **M-1** — Add balance-before/after pattern for fee-on-transfer token support.
2. **M-2** — Normalize contribution tracking (gross vs net).
3. **L-2** — Cap `creationFee` to a reasonable maximum.
