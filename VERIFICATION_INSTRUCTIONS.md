# Gravity Explorer Verification Instructions

## Contract Details
- Address: `0x8Aa4264b11dDceb272DE50CE5792D3B299845184`
- File to use: `TheOpenMarket-verified.sol` (properly ordered flattened file)

## Verification Steps

1. Go to: https://explorer.gravity.xyz/address/0x8Aa4264b11dDceb272DE50CE5792D3B299845184

2. Click **"Contract"** → **"Verify & Publish"**

3. Fill in the form:
   - **Compiler Type:** Solidity (Single file)
   - **Compiler Version:** v0.8.21+commit.d9974bed
   - **Open Source License Type:** MIT License
   - **Optimization Enabled:** Yes
   - **Optimization Runs:** 200
   - **Contract Code:** Copy entire contents of `TheOpenMarket-verified.sol`

4. **IMPORTANT - Advanced Options:**
   - **Via IR:** ✅ **YES** (Enable this checkbox!)

5. **Constructor Arguments (ABI-encoded):**
   You need the addresses used during deployment:
   - `initialOwner`: <YOUR_OWNER_ADDRESS>
   - `_treasury`: <YOUR_TREASURY_ADDRESS>
   
   To encode them, use this format (remove 0x prefix):
   ```
   000000000000000000000000<OWNER_ADDRESS_WITHOUT_0x>000000000000000000000000<TREASURY_ADDRESS_WITHOUT_0x>
   ```
   
   Or use an ABI encoder tool online.

## Files Created
- `TheOpenMarket-verified.sol` - Properly ordered flattened contract (USE THIS)
- `TheOpenMarket-flattened.sol` - Original flattened (wrong order, don't use)

## Why TheOpenMarket-verified.sol?
The Hardhat flatten tool put base contracts AFTER the derived contract, which violates Solidity's requirement. The verified file reorders everything correctly:
- Lines 1-22: Header (SPDX, pragma, comments)
- Lines 23-1439: OpenZeppelin base contracts (Ownable, Context, ERC721Holder, etc.)
- Lines 1440+: TheOpenMarket contract

This matches Solidity's requirement: "Definition of base has to precede definition of derived contract"
