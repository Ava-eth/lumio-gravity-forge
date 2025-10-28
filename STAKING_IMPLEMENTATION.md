# NFT Staking Implementation

## Overview
Non-custodial NFT staking system where NFTs remain in users' wallets while earning staking rewards.

## Smart Contract
- **Address**: `0x6140481D723C65072B8d8990493Ab8F849589DAD`
- **Network**: Gravity Alpha Mainnet (Chain ID: 1625)
- **Type**: Non-custodial (NFTs stay in user wallet)

## Features

### ✅ Core Staking Functions
1. **Stake NFT** - Lock NFT for rewards (non-custodial)
2. **Unstake NFT** - Unlock and claim rewards
3. **Auto-Unlock** - Automatically unstake after lock period (costs 2 G fee)
4. **Verified Collections Only** - Only verified collections can be staked

### ✅ Auto-Unlock Feature
- **Fee**: 2 G tokens
- **Benefit**: Automatically unstakes NFT when lock period expires
- **Optional**: Users can stake without auto-unlock for free

### ✅ Event Tracking
All staking events are automatically tracked:
- `NFTStaked` - When user stakes an NFT
- `NFTUnstaked` - When user unstakes an NFT
- `AutoUnlockSet` - When auto-unlock is enabled
- `CollectionVerified` - When collection is verified for staking

## Implementation Details

### Hooks Created
1. **useNFTStaking** (`src/hooks/useNFTStaking.ts`)
   - `stakeNFT()` - Stake an NFT with lock period
   - `unstakeNFT()` - Unstake an NFT
   - `getStakeInfo()` - Get staking details for NFT
   - `userStakeCount` - Number of NFTs user has staked
   - `autoUnlockFee` - Current auto-unlock fee (2 G)

2. **useStakingEventListener** (`src/hooks/useContractEventListeners.ts`)
   - Listens to all staking events
   - Automatically records activities
   - Provides real-time toast notifications

### Components Created
1. **FunctionalStakingSection** (`src/components/staking/FunctionalStakingSection.tsx`)
   - Main staking interface
   - Shows user stats and available NFTs
   - Flip animation for better UX

2. **StakeNFTDialog** (`src/components/staking/StakeNFTDialog.tsx`)
   - Dialog for staking configuration
   - Lock period selection
   - Auto-unlock toggle
   - Shows fee breakdown

3. **StakedNFTCard** (`src/components/staking/StakedNFTCard.tsx`)
   - Displays staked NFT details
   - Shows lock status and time remaining
   - Unstake button with validation

### Activity Tracking
New activity types added:
- `stake` - Records when NFT is staked
- `unstake` - Records when NFT is unstaked

Database functions:
- Activities are automatically logged via event listeners
- User history updated in real-time

## User Flow

### Staking an NFT
1. User navigates to Staking section (/#StakeNFT)
2. Connects wallet if not connected
3. Clicks "View Your NFTs" to see available NFTs
4. Selects NFT to stake
5. Configures lock period (days)
6. Optionally enables auto-unlock (2 G fee)
7. Confirms transaction
8. Event listener automatically records activity

### Unstaking an NFT
1. User views their staked NFTs
2. Clicks "Unstake NFT" on desired NFT
3. If auto-unlock enabled and still locked, button is disabled
4. If manual or lock period expired, user can unstake
5. Confirms transaction
6. Event listener automatically records activity

## Smart Contract Functions Used

```solidity
// Stake NFT (non-custodial)
function stake(
  address collection,
  uint256 tokenId,
  uint256 lockPeriod,
  bool enableAutoUnlock
) external payable;

// Unstake NFT
function unstake(
  address collection,
  uint256 tokenId
) external;

// Get stake info
function stakes(
  address user,
  address collection,
  uint256 tokenId
) external view returns (
  address collection,
  uint256 tokenId,
  address staker,
  uint256 startTime,
  uint256 unlockTime,
  bool autoUnlock,
  bool active
);
```

## Security Features
- ✅ Non-custodial (NFTs never leave user wallet)
- ✅ Only verified collections can be staked
- ✅ Auto-unlock prevents permanent locks
- ✅ ReentrancyGuard on all functions
- ✅ Pausable for emergency stops

## Next Steps
- [ ] Implement rewards calculation
- [ ] Add APY display
- [ ] Create staked NFTs view in profile
- [ ] Add staking analytics dashboard
- [ ] Implement collection verification UI

## Testing
To test staking:
1. Ensure you have NFTs from verified collections
2. Go to homepage → NFT Staking section
3. Connect wallet
4. View your NFTs and try staking one
5. Check your profile's activity feed for the stake event
