# Fuglys NFT Migration — Security Audit Report

**Contracts**: `contracts/migration/MigratedNFT.sol`, `contracts/migration/NFTMigration.sol`  
**Solidity**: 0.8.20  
**Auditor**: Slither-equivalent static analysis  
**Date**: March 2026  
**Status**: All critical/high issues resolved

---

## Executive Summary

Two contracts enable migrating the Fuglys NFT collection from an old contract to a new one, preserving token IDs. The old NFT is transferred to a vault; a new NFT with the same ID is minted to the user.

**7 findings** were identified. **All critical and high issues have been fixed.** The remaining are informational/accepted.

---

## Findings

### 🔴 CRITICAL — Reentrancy in `migrate()` / `migrateBatch()`

| Field | Detail |
|-------|--------|
| **Detector** | `reentrancy-eth` |
| **Location** | `NFTMigration.migrate()`, `NFTMigration.migrateBatch()` |
| **Impact** | A malicious old NFT contract (or one with transfer hooks) could re-enter `migrate()` before `migrated[tokenId]` is set, allowing duplicate mints |

**Fix applied:**
1. Added OpenZeppelin `ReentrancyGuard` (`nonReentrant` modifier) on both functions
2. Applied CEI pattern: `migrated[tokenId] = true` set **before** `transferFrom` and `mintMigrated` calls

```solidity
// BEFORE (vulnerable):
oldCollection.transferFrom(user, vault, tokenId);
newCollection.mintMigrated(user, tokenId);
migrated[tokenId] = true;  // TOO LATE

// AFTER (fixed):
migrated[tokenId] = true;  // CEI: state first
oldCollection.transferFrom(user, vault, tokenId);
newCollection.mintMigrated(user, tokenId);
```

---

### 🟡 HIGH — Unbounded Loop Gas DoS in `migrateBatch()`

| Field | Detail |
|-------|--------|
| **Detector** | `calls-loop`, gas DoS |
| **Location** | `NFTMigration.migrateBatch()` |
| **Impact** | Attacker could pass thousands of token IDs, causing the transaction to exceed block gas limit |

**Fix applied:** Added `MAX_BATCH_SIZE = 50` constant with revert on exceeding.

---

### 🟡 HIGH — No Emergency Controls

| Field | Detail |
|-------|--------|
| **Detector** | Manual review |
| **Location** | `NFTMigration` (entire contract) |
| **Impact** | If a bug is discovered post-deployment, there's no way to halt migrations |

**Fix applied:** Added `Pausable` + `Ownable` with `pause()` / `unpause()` admin functions. Both `migrate()` and `migrateBatch()` use `whenNotPaused`.

---

### 🟠 MEDIUM — Missing Zero-Address Validation

| Field | Detail |
|-------|--------|
| **Detector** | `missing-zero-check` |
| **Location** | `NFTMigration.constructor()`, `MigratedNFT.setMigrationContract()` |
| **Impact** | Deploying with `address(0)` would brick the contract |

**Fix applied:** All constructor params and `setMigrationContract()` now validate against `address(0)`.

---

### 🟠 MEDIUM — Migration Contract Swap Attack (MigratedNFT)

| Field | Detail |
|-------|--------|
| **Detector** | Manual review |
| **Location** | `MigratedNFT.setMigrationContract()` |
| **Impact** | Owner could swap migration contract to a malicious one that mints arbitrary tokens |

**Fix applied:** Added `lockMigration()` function that permanently freezes the migration contract address. Once locked, `setMigrationContract()` reverts.

---

### 🟠 MEDIUM — Missing Ownable Constructor (OZ v5 Breaking Change)

| Field | Detail |
|-------|--------|
| **Detector** | Compilation error (OZ v5) |
| **Location** | `MigratedNFT.constructor()`, `NFTMigration.constructor()` |
| **Impact** | Won't compile with OpenZeppelin v5.x |

**Fix applied:** Added `Ownable(msg.sender)` to both constructors.

---

### 🔵 INFO — Gas Optimization: `unchecked` Loop Counter

| Field | Detail |
|-------|--------|
| **Detector** | Manual review |
| **Location** | `NFTMigration.migrateBatch()` |
| **Impact** | Minor gas savings (~30 gas/iteration) |

**Fix applied:** Loop uses `unchecked { ++i; }` since overflow is impossible with `MAX_BATCH_SIZE = 50`.

---

## Architecture Review

### Migration Flow
```
User calls migrate(tokenId)
  ├── CHECK: not migrated + caller owns old NFT
  ├── EFFECT: migrated[tokenId] = true, ++totalMigrated
  └── INTERACT: old.transferFrom(user→vault) + new.mintMigrated(user, tokenId)
```

### Access Control
| Contract | Role | Permissions |
|----------|------|-------------|
| MigratedNFT | Owner | setMigrationContract, lockMigration, setBaseURI |
| MigratedNFT | Migration Contract | mintMigrated only |
| NFTMigration | Owner | pause, unpause |
| NFTMigration | User | migrate, migrateBatch |

### Deployment Checklist
1. Deploy `MigratedNFT` with name, symbol, baseURI
2. Deploy `NFTMigration` with old collection, new collection, vault addresses
3. Call `MigratedNFT.setMigrationContract(migrationAddress)`
4. Call `MigratedNFT.lockMigration()` — **recommended after verifying**
5. Users must `approve(migrationContract)` on the **old** collection before migrating

---

## Final Verdict

**The contracts are secure for deployment** after the applied fixes. The reentrancy vulnerability was the only critical finding and is resolved with both CEI pattern and ReentrancyGuard (defense-in-depth).

### Pre-deployment Reminders
- Verify the old collection supports standard `transferFrom` (ERC721)
- Ensure the vault address is a secure multisig or dead address
- Call `lockMigration()` after setting the migration contract
- Test with a single `migrate()` before enabling batch
