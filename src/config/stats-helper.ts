/**
 * Collection Stats Helper Contract Configuration
 * 
 * This helper contract aggregates statistics from:
 * - NFT Factory collections (supply, mint price, holders)
 * - Lumio Marketplace (Lumio-deployed collections)
 * - Open Marketplace (external NFTs - TheOpenMarket)
 * 
 * Deployed: 0x59fa25258B7b45F6aE320a33c9E421A81EeD5444
 */

export const STATS_HELPER_ADDRESS = '0x59fa25258B7b45F6aE320a33c9E421A81EeD5444' as const;

export const STATS_HELPER_ABI = [
  {
    type: 'constructor',
    inputs: [
      { name: '_nftFactory', type: 'address', internalType: 'address' },
      { name: '_openMarketplace', type: 'address', internalType: 'address' },
      { name: '_lumioMarketplace', type: 'address', internalType: 'address' },
    ],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'getAllCollections',
    inputs: [],
    outputs: [{ name: '', type: 'address[]', internalType: 'address[]' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getAllCollectionStats',
    inputs: [],
    outputs: [
      {
        name: 'allStats',
        type: 'tuple[]',
        internalType: 'struct CollectionStatsHelper.CollectionStats[]',
        components: [
          { name: 'collectionAddress', type: 'address', internalType: 'address' },
          { name: 'name', type: 'string', internalType: 'string' },
          { name: 'symbol', type: 'string', internalType: 'string' },
          { name: 'owner', type: 'address', internalType: 'address' },
          { name: 'totalSupply', type: 'uint256', internalType: 'uint256' },
          { name: 'maxSupply', type: 'uint256', internalType: 'uint256' },
          { name: 'mintPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'baseURI', type: 'string', internalType: 'string' },
          { name: 'totalHolders', type: 'uint256', internalType: 'uint256' },
          { name: 'floorPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'listedCount', type: 'uint256', internalType: 'uint256' },
          { name: 'auctionCount', type: 'uint256', internalType: 'uint256' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getCollectionStats',
    inputs: [{ name: 'collection', type: 'address', internalType: 'address' }],
    outputs: [
      {
        name: 'stats',
        type: 'tuple',
        internalType: 'struct CollectionStatsHelper.CollectionStats',
        components: [
          { name: 'collectionAddress', type: 'address', internalType: 'address' },
          { name: 'name', type: 'string', internalType: 'string' },
          { name: 'symbol', type: 'string', internalType: 'string' },
          { name: 'owner', type: 'address', internalType: 'address' },
          { name: 'totalSupply', type: 'uint256', internalType: 'uint256' },
          { name: 'maxSupply', type: 'uint256', internalType: 'uint256' },
          { name: 'mintPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'baseURI', type: 'string', internalType: 'string' },
          { name: 'totalHolders', type: 'uint256', internalType: 'uint256' },
          { name: 'floorPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'listedCount', type: 'uint256', internalType: 'uint256' },
          { name: 'auctionCount', type: 'uint256', internalType: 'uint256' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getFloorPrice',
    inputs: [{ name: 'collectionAddress', type: 'address', internalType: 'address' }],
    outputs: [{ name: '', type: 'uint256', internalType: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getListedCount',
    inputs: [{ name: 'collectionAddress', type: 'address', internalType: 'address' }],
    outputs: [{ name: '', type: 'uint256', internalType: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getMarketplaceStats',
    inputs: [{ name: 'collection', type: 'address', internalType: 'address' }],
    outputs: [
      { name: 'floorPrice', type: 'uint256', internalType: 'uint256' },
      { name: 'listedCount', type: 'uint256', internalType: 'uint256' },
      { name: 'auctionCount', type: 'uint256', internalType: 'uint256' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getSupplyInfo',
    inputs: [{ name: 'collectionAddress', type: 'address', internalType: 'address' }],
    outputs: [
      { name: 'totalSupply', type: 'uint256', internalType: 'uint256' },
      { name: 'maxSupply', type: 'uint256', internalType: 'uint256' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getUniqueHoldersCount',
    inputs: [
      { name: 'collection', type: 'address', internalType: 'address' },
      { name: 'totalSupply', type: 'uint256', internalType: 'uint256' },
    ],
    outputs: [{ name: '', type: 'uint256', internalType: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getAllHolders',
    inputs: [
      { name: 'collection', type: 'address', internalType: 'address' },
      { name: 'totalSupply', type: 'uint256', internalType: 'uint256' },
    ],
    outputs: [{ name: '', type: 'address[]', internalType: 'address[]' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'batchGetFloorPrices',
    inputs: [{ name: 'collectionAddresses', type: 'address[]', internalType: 'address[]' }],
    outputs: [{ name: 'floorPrices', type: 'uint256[]', internalType: 'uint256[]' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'batchGetHolderCounts',
    inputs: [{ name: 'collectionAddresses', type: 'address[]', internalType: 'address[]' }],
    outputs: [{ name: 'holderCounts', type: 'uint256[]', internalType: 'uint256[]' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getBatchCollectionStats',
    inputs: [{ name: 'collections', type: 'address[]', internalType: 'address[]' }],
    outputs: [
      {
        name: '',
        type: 'tuple[]',
        internalType: 'struct CollectionStatsHelper.CollectionStats[]',
        components: [
          { name: 'collectionAddress', type: 'address', internalType: 'address' },
          { name: 'name', type: 'string', internalType: 'string' },
          { name: 'symbol', type: 'string', internalType: 'string' },
          { name: 'owner', type: 'address', internalType: 'address' },
          { name: 'totalSupply', type: 'uint256', internalType: 'uint256' },
          { name: 'maxSupply', type: 'uint256', internalType: 'uint256' },
          { name: 'mintPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'baseURI', type: 'string', internalType: 'string' },
          { name: 'totalHolders', type: 'uint256', internalType: 'uint256' },
          { name: 'floorPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'listedCount', type: 'uint256', internalType: 'uint256' },
          { name: 'auctionCount', type: 'uint256', internalType: 'uint256' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'nftFactory',
    inputs: [],
    outputs: [{ name: '', type: 'address', internalType: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'openMarketplace',
    inputs: [],
    outputs: [{ name: '', type: 'address', internalType: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'lumioMarketplace',
    inputs: [],
    outputs: [{ name: '', type: 'address', internalType: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'owner',
    inputs: [],
    outputs: [{ name: '', type: 'address', internalType: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'renounceOwnership',
    inputs: [],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'setNFTFactory',
    inputs: [{ name: '_nftFactory', type: 'address', internalType: 'address' }],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'setOpenMarketplace',
    inputs: [{ name: '_openMarketplace', type: 'address', internalType: 'address' }],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'setLumioMarketplace',
    inputs: [{ name: '_lumioMarketplace', type: 'address', internalType: 'address' }],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'transferOwnership',
    inputs: [{ name: 'newOwner', type: 'address', internalType: 'address' }],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'event',
    name: 'FactoryUpdated',
    inputs: [
      { name: 'oldFactory', type: 'address', indexed: true, internalType: 'address' },
      { name: 'newFactory', type: 'address', indexed: true, internalType: 'address' },
    ],
    anonymous: false,
  },
  {
    type: 'event',
    name: 'OpenMarketplaceUpdated',
    inputs: [
      { name: 'oldMarketplace', type: 'address', indexed: true, internalType: 'address' },
      { name: 'newMarketplace', type: 'address', indexed: true, internalType: 'address' },
    ],
    anonymous: false,
  },
  {
    type: 'event',
    name: 'LumioMarketplaceUpdated',
    inputs: [
      { name: 'oldMarketplace', type: 'address', indexed: true, internalType: 'address' },
      { name: 'newMarketplace', type: 'address', indexed: true, internalType: 'address' },
    ],
    anonymous: false,
  },
  {
    type: 'event',
    name: 'OwnershipTransferred',
    inputs: [
      { name: 'previousOwner', type: 'address', indexed: true, internalType: 'address' },
      { name: 'newOwner', type: 'address', indexed: true, internalType: 'address' },
    ],
    anonymous: false,
  },
] as const;
