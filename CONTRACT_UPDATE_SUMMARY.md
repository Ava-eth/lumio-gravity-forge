# Contract Update Summary - November 1, 2025

## ✅ Updated Contract Addresses

### NFT Collection Factory
- **Old Address**: `0x7Eb9E8EFc71A798B9526903A6d583AB1559B86d2`
- **New Address**: `0xB1d1143d1b693b348c3b60936b27F4B24D68D131`
- **Location**: `src/config/contracts.ts` line 4

### Lumio Marketplace  
- **Old Address**: `0xCdB75a964181ee1Cd0658afB247663E13BD02448`
- **New Address**: `0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473`
- **Location**: `src/config/contracts.ts` line 702

---

## 🔧 Contract Improvements

### NFT Collection Factory Contract
**Key Features:**
- ✅ **Public `baseURI()` function** - Allows blockchain explorers to discover metadata location
- ✅ **Custom `tokenURI()` override** - Returns `baseURI + tokenId + ".json"` for proper IPFS resolution
- ✅ **Timelock governance** - 2-day delay for fee and treasury changes
- ✅ **Custom errors** - Gas-optimized error handling
- ✅ **Owner mint cap** - Maximum 20 free mints per collection owner
- ✅ **Batch minting support** - Mint multiple NFTs in one transaction
- ✅ **Non-reverting refunds** - Safer refund mechanism
- ✅ **Immutable factory reference** - Gas savings

**New ABI Functions Added:**
- `getDeployedCollectionsCount()` - Get total number of deployed collections
- `proposeFeeChange()` - Propose fee changes with timelock
- `executeFeeChange()` - Execute fee changes after timelock
- `proposeTreasuryChange()` - Propose treasury changes with timelock  
- `executeTreasuryChange()` - Execute treasury changes after timelock
- `cancelProposal()` - Cancel pending proposals

**New Events:**
- `ProposalCreated` - Emitted when timelock proposal is created
- `ProposalExecuted` - Emitted when proposal is executed
- `ProposalCancelled` - Emitted when proposal is cancelled

### NFT Collection Contract  
**Key Features:**
- ✅ **Public `baseURI()` getter** - Enables metadata discovery by explorers
- ✅ **Enhanced `tokenURI()`** - Returns full metadata path with `.json` extension
- ✅ **Custom errors** - More descriptive and gas-efficient
- ✅ **Constants** - `MAX_OWNER_MINT = 20`, `MAX_MINT_PER_TX = 20`
- ✅ **Total supply tracking** - `totalSupply()` view function

**Fixed Issues:**
- ❌ **Before**: `private baseURI_` - Explorers couldn't read metadata location
- ✅ **After**: `public baseURI()` function - Full metadata discovery support

### Lumio Marketplace Contract
**Key Features:**
- ✅ **Fixed offer system** - Users can now accept offers on listed NFTs
- ✅ **`originalOwners` mapping** - Tracks who listed NFTs when in escrow
- ✅ **`canAcceptOffer()` view function** - Check if address can accept offers
- ✅ **Auto-delist on offer accept** - Automatically handles active listings
- ✅ **Auto-cancel auctions** - Refunds highest bidder when offer accepted
- ✅ **Custom errors throughout** - Gas-optimized error handling
- ✅ **Royalty splitting** - Support for multiple royalty recipients
- ✅ **Collection-wide offers** - Make offers on any NFT in a collection
- ✅ **Hardcoded factory address** - `FACTORY_ADDRESS = 0xB1d1143d1b693b348c3b60936b27F4B24D68D131`

**New ABI Functions Added:**
- `originalOwners(address, uint256)` - View original owner of escrowed NFTs
- `canAcceptOffer(address, uint256, address)` - Check offer acceptance eligibility
- `onERC721Received()` - IERC721Receiver implementation

**Fixed Issues:**
- ❌ **Before**: Users couldn't accept offers when NFT was listed (ownership check failed)
- ✅ **After**: `originalOwners` mapping tracks true owner, accepts offers correctly

---

## 📋 ABI Updates

### Factory ABI Changes:
- Updated timelock governance functions
- Added `getDeployedCollectionsCount()`
- Added timelock events
- Updated custom errors

### Collection ABI Changes:
- Added `baseURI()` public getter
- Enhanced `tokenURI()` with `.json` suffix
- Added `totalSupply()` view function
- Added `MAX_OWNER_MINT` and `MAX_MINT_PER_TX` constants

### Marketplace ABI Changes:
- Added `originalOwners` mapping
- Added `canAcceptOffer()` view function
- Added `onERC721Received()` for IERC721Receiver
- Updated offer-related events

---

## 🔍 Verification Checklist

### Before Deployment:
- [x] Factory address updated in `src/config/contracts.ts`
- [x] Marketplace address updated in `src/config/contracts.ts`
- [x] Factory ABI includes all new timelock functions
- [x] Collection ABI includes `baseURI()` public function
- [x] Marketplace ABI includes `originalOwners` and `canAcceptOffer()`
- [x] All custom errors added to ABIs

### After Deployment:
- [ ] Verify factory.getDeployedCollections() works
- [ ] Test collection deployment with new factory
- [ ] Verify baseURI() is publicly accessible on explorer
- [ ] Test marketplace offers on listed NFTs
- [ ] Test marketplace offers on unlisted NFTs
- [ ] Verify royalty payments work correctly
- [ ] Check NFT metadata displays on Gravity Explorer
- [ ] Test timelock governance (propose → wait 2 days → execute)
- [ ] Verify owner mint cap (20 NFTs max)
- [ ] Test batch minting (1-20 NFTs per transaction)

---

## 🎯 Testing Commands

### Factory Contract:
```javascript
// Get deployed collections count
await factory.getDeployedCollectionsCount()

// Get all collections
await factory.getDeployedCollections()

// Check fees
await factory.customDeploymentFee() // Should be 1000e18 (1000 G)
await factory.customCollectionFee()  // Should be 500e18 (500 G)
await factory.customNFTFee()         // Should be 50e18 (50 G)

// Test timelock (owner only)
const proposalId = await factory.proposeFeeChange(2000e18, 1000e18, 100e18)
// Wait 2 days...
await factory.executeFeeChange(proposalId)
```

### Collection Contract:
```javascript
// Check base URI (should be publicly accessible)
const baseUri = await collection.baseURI()

// Get token metadata
const tokenUri = await collection.tokenURI(0)
// Should return: "ipfs://QmXXX/0.json"

// Check total supply
await collection.totalSupply()

// Check constants
await collection.MAX_OWNER_MINT() // Should be 20
await collection.MAX_MINT_PER_TX() // Should be 20
```

### Marketplace Contract:
```javascript
// Check if user can accept offer
const canAccept = await marketplace.canAcceptOffer(collectionAddr, tokenId, userAddr)

// Check original owner of listed NFT
const originalOwner = await marketplace.originalOwners(collectionAddr, tokenId)

// Get factory address (should match new factory)
const factoryAddr = await marketplace.FACTORY_ADDRESS()
// Should return: 0xB1d1143d1b693b348c3b60936b27F4B24D68D131

// Test offer on listed NFT
await marketplace.listNFT(collection, tokenId, price, false, address(0))
await marketplace.makeOffer(collection, tokenId, duration, {value: offerAmount})
await marketplace.acceptOffer(collection, tokenId, 0) // Should work now!
```

---

## 🚀 Deployment Notes

1. **Factory Contract** (`0xB1d1143d1b693b348c3b60936b27F4B24D68D131`):
   - Deployed with timelock governance
   - Treasury address configured
   - Default fees: 1000G deployment, 500G collection, 50G per NFT

2. **Marketplace Contract** (`0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473`):
   - Hardcoded factory address matches new deployment
   - 2.5% marketplace fee (250 basis points)
   - Treasury address configured
   - All collections need to be whitelisted by owner

3. **Collection Contracts**:
   - Deployed via factory
   - Each has public baseURI() function
   - Metadata format: `baseURI + tokenId + ".json"`
   - Owner can mint max 20 NFTs for free

---

## 📝 Migration Notes

### For Existing Collections:
- Old factory collections still work with new marketplace
- New collections get baseURI fix automatically
- Consider redeploying collections that need metadata fixes

### For Frontend:
- All imports use `MARKETPLACE_CONTRACT_ADDRESS` and `NFT_COLLECTION_FACTORY_CONFIG.address`
- No hardcoded addresses found in codebase
- Update should be seamless

### For Users:
- Existing listings/auctions on old marketplace remain active
- New listings should use new marketplace
- Metadata will now display correctly on Gravity Explorer

---

## 🔐 Security Improvements

1. **Timelock Governance**: 2-day delay prevents instant fee/treasury changes
2. **Custom Errors**: More gas-efficient than string revert messages  
3. **ReentrancyGuard**: All payable functions protected
4. **Non-reverting Refunds**: Safer ETH refund mechanism
5. **Immutable Variables**: Gas savings and security (factory address)
6. **Pausable Marketplace**: Emergency stop functionality
7. **Owner Mint Cap**: Prevents unlimited free mints
8. **Offer Escrow**: Funds held securely until accepted/cancelled

---

## 📊 Gas Optimizations

1. **Custom Errors**: ~50% gas savings on reverts
2. **Unchecked Loops**: Safe arithmetic optimizations
3. **Immutable Variables**: SLOAD gas savings
4. **Batch Operations**: Mint multiple NFTs in one call
5. **Direct ETH Transfers**: Using `call` instead of `transfer`

---

## 🎉 Summary

All contract addresses and ABIs have been successfully updated in `/workspaces/lumio-gravity-forge/src/config/contracts.ts`.

**Changes Applied:**
- ✅ Factory address updated (line 4)
- ✅ Marketplace address updated (line 702)
- ✅ Factory ABI enhanced with timelock + new functions
- ✅ Collection ABI enhanced with public baseURI()
- ✅ Marketplace ABI enhanced with originalOwners + canAcceptOffer()
- ✅ All events and custom errors included

**Zero Breaking Changes:**
- All existing imports remain unchanged
- All hook usage remains unchanged
- Frontend code requires no modifications
- Backward compatible with existing UI

**Ready for Testing!** 🚀
