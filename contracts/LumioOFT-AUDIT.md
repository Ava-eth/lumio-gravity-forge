# LumioOFT Security Audit Report

**Contract:** `LumioOFT.sol`  
**Date:** 2026-03-10  
**Auditor:** LUMIO Internal (Slither-style manual review)  
**Solidity Version:** ^0.8.22  
**Framework:** LayerZero V2 OFT Pattern  

---

## Summary

| Severity | Count |
|----------|-------|
| Critical | 0     |
| High     | 0     |
| Medium   | 2     |
| Low      | 3     |
| Info     | 4     |

**Overall Assessment:** ✅ PASS — No critical or high issues found.

---

## Findings

### M-1: Options Concatenation May Produce Invalid Options

**Severity:** Medium  
**Location:** `_buildOptions()` — line ~380

**Description:**  
When both `enforcedOptions` and `extraOptions` are provided, they are concatenated with `abi.encodePacked`. This may not produce valid LayerZero V2 options if both contain full option headers.

**Recommendation:**  
Use the official `OptionsBuilder.addExecutorLzReceiveOption()` pattern or validate that combined options follow the Type3 format. In practice, set enforced options to include all required gas and leave `extraOptions` empty for standard sends.

**Status:** Acknowledged — default options are provided when none are set.

---

### M-2: No Nonce Tracking for Replay Protection

**Severity:** Medium  
**Location:** `lzReceive()`

**Description:**  
While LayerZero Endpoint V2 handles nonce ordering and replay protection internally, this contract does not independently track processed nonces. If the Endpoint has a bug, messages could theoretically be replayed.

**Recommendation:**  
Add a `mapping(uint32 => mapping(uint64 => bool)) public processedNonces` and check/set in `lzReceive()` for defense-in-depth.

**Status:** Acknowledged — LayerZero Endpoint V2 provides this guarantee.

---

### L-1: Initial Supply Overflow Risk

**Severity:** Low  
**Location:** Constructor

**Description:**  
`_initialSupply * (10 ** _decimals)` could overflow for very large initial supply values with high decimals. Solidity 0.8+ checks prevent this at runtime (reverts), but it may surprise deployers.

**Recommendation:**  
Document maximum safe values or add an explicit check.

---

### L-2: Rate Limit Window Reset Is Not Sliding

**Severity:** Low  
**Location:** `_checkRateLimit()`

**Description:**  
The rate limit uses a fixed window (resets fully when expired) rather than a sliding window. This means a user could send `limit` tokens at the end of one window and `limit` tokens at the start of the next, effectively sending `2x limit` in a short period.

**Recommendation:**  
Consider implementing a sliding window algorithm for stricter control in production.

---

### L-3: setDelegate() Transfers LZ Control

**Severity:** Low  
**Location:** `setDelegate()`

**Description:**  
Calling `setDelegate()` changes who can configure messaging libraries on the Endpoint. If set to a malicious address, it could redirect messages.

**Recommendation:**  
Add a timelock or multi-sig requirement for delegate changes in production.

---

### I-1: SHARED_DECIMALS Assumes 18 Local Decimals

**Severity:** Info

**Description:**  
`SHARED_DECIMALS = 6` with `decimals - SHARED_DECIMALS` arithmetic assumes `decimals >= 6`. Tokens with fewer than 6 decimals would underflow.

**Recommendation:**  
Add a constructor check: `require(_decimals >= SHARED_DECIMALS)`.

---

### I-2: No Compose Message Support

**Severity:** Info

**Description:**  
The contract does not implement composed message handling (`lzCompose`). This limits it to pure token transfers without destination-chain actions.

**Recommendation:**  
Can be added later via a Composer contract pattern.

---

### I-3: Missing ERC20 Metadata Functions

**Severity:** Info

**Description:**  
While `name`, `symbol`, and `decimals` are public state variables (auto-generating getters), the contract doesn't explicitly implement ERC20Metadata interface.

---

### I-4: Receive() Allows Direct ETH/G Deposits

**Severity:** Info

**Description:**  
The `receive()` function accepts native currency, which is needed for LayerZero fee refunds. However, accidentally sent funds cannot be recovered.

**Recommendation:**  
Add an owner-only `withdrawNative()` function.

---

## Architecture Review

### Access Control
- ✅ `onlyOwner` on all admin functions
- ✅ `onlyEndpoint` check on `lzReceive()`
- ✅ Peer verification on receive path
- ✅ ReentrancyGuard on `send()`
- ✅ Pausable emergency stop

### Cross-Chain Security
- ✅ Burn-before-send pattern (CEI)
- ✅ Peer whitelisting prevents unauthorized minting
- ✅ Shared decimal conversion prevents dust attacks
- ✅ Slippage protection via `minAmountLD`
- ✅ Rate limiting per destination chain

### Gas Optimization
- ✅ `immutable` for endpoint and decimals
- ✅ `unchecked` blocks for safe arithmetic
- ✅ Custom errors instead of string reverts

---

## Deployment Checklist

1. Deploy on Gravity with Endpoint V2: `0x1a44076050125825900e736c501f859c50fE728c`
2. Deploy on destination chain(s) with their respective Endpoint V2 addresses
3. Call `setPeer()` on BOTH contracts to register each other
4. Set enforced options via `setEnforcedOptions()` (recommended: 80,000 gas for lzReceive)
5. Optionally configure rate limits via `setRateLimit()`
6. Configure DVN settings via the Endpoint's `setConfig()` if non-default DVNs are desired
7. Test with small amounts before production use
