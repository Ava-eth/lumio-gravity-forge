// ============================================================
// NFT Collection Factory V1 (DEPRECATED - Use V2 for new deployments)
// Deployed on Gravity Chain with Timelock Governance
// V1 supports single-address whitelist only
// ============================================================
export const NFT_COLLECTION_FACTORY_V1_CONFIG = {
  address: "0xB1d1143d1b693b348c3b60936b27F4B24D68D131",
  abi: [
    {
      inputs: [{ internalType: "address", name: "_initialTreasury", type: "address" }],
      stateMutability: "nonpayable",
      type: "constructor",
    },
    {
      inputs: [
        { internalType: "string", name: "_name", type: "string" },
        { internalType: "string", name: "_symbol", type: "string" },
        { internalType: "string", name: "_baseURI", type: "string" },
        { internalType: "uint96", name: "_royaltyFee", type: "uint96" },
        { internalType: "address", name: "_royaltyReceiver", type: "address" },
        { internalType: "uint256", name: "_mintPrice", type: "uint256" },
        { internalType: "uint256", name: "_maxSupply", type: "uint256" },
      ],
      name: "createCollection",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "_amount", type: "uint256" }],
      name: "collectMintFees",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [],
      name: "getDeployedCollections",
      outputs: [{ internalType: "address[]", name: "", type: "address[]" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "getDeployedCollectionsCount",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "DEPLOYMENT_FEE",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "COLLECTION_FEE",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "NFT_FEE",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "customDeploymentFee",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "customCollectionFee",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "customNFTFee",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "treasury",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "_treasury", type: "address" }],
      name: "setTreasury",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "uint256", name: "_deployFee", type: "uint256" },
        { internalType: "uint256", name: "_collFee", type: "uint256" },
        { internalType: "uint256", name: "_nftFee", type: "uint256" },
      ],
      name: "setFees",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "withdrawTreasury",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      name: "deployedCollections",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "owner",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "address", name: "deployer", type: "address" },
        { indexed: false, internalType: "string", name: "name", type: "string" },
        { indexed: false, internalType: "string", name: "symbol", type: "string" },
      ],
      name: "CollectionDeployed",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [{ indexed: true, internalType: "address", name: "newTreasury", type: "address" }],
      name: "TreasuryUpdated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "treasury", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "TreasuryWithdrawn",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: false, internalType: "uint256", name: "deployFee", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "collFee", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "nftFee", type: "uint256" },
      ],
      name: "FeesUpdated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "user", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
        { indexed: false, internalType: "bool", name: "success", type: "bool" },
      ],
      name: "RefundAttempted",
      type: "event",
    },
    // Timelock functions
    {
      inputs: [
        { internalType: "uint256", name: "_deployFee", type: "uint256" },
        { internalType: "uint256", name: "_collFee", type: "uint256" },
        { internalType: "uint256", name: "_nftFee", type: "uint256" },
      ],
      name: "proposeFeeChange",
      outputs: [{ internalType: "bytes32", name: "", type: "bytes32" }],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "bytes32", name: "proposalId", type: "bytes32" }],
      name: "executeFeeChange",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "_treasury", type: "address" }],
      name: "proposeTreasuryChange",
      outputs: [{ internalType: "bytes32", name: "", type: "bytes32" }],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "bytes32", name: "proposalId", type: "bytes32" }],
      name: "executeTreasuryChange",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "bytes32", name: "proposalId", type: "bytes32" }],
      name: "cancelProposal",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "TIMELOCK_DELAY",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "bytes32", name: "", type: "bytes32" }],
      name: "proposals",
      outputs: [
        { internalType: "uint256", name: "deployFee", type: "uint256" },
        { internalType: "uint256", name: "collectionFee", type: "uint256" },
        { internalType: "uint256", name: "nftFee", type: "uint256" },
        { internalType: "address", name: "newTreasury", type: "address" },
        { internalType: "uint8", name: "proposalType", type: "uint8" },
        { internalType: "uint256", name: "executeAfter", type: "uint256" },
        { internalType: "bool", name: "executed", type: "bool" },
        { internalType: "bool", name: "cancelled", type: "bool" },
      ],
      stateMutability: "view",
      type: "function",
    },
    // Timelock events
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "bytes32", name: "proposalId", type: "bytes32" },
        { indexed: false, internalType: "uint8", name: "proposalType", type: "uint8" },
        { indexed: false, internalType: "uint256", name: "executeAfter", type: "uint256" },
      ],
      name: "ProposalCreated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [{ indexed: true, internalType: "bytes32", name: "proposalId", type: "bytes32" }],
      name: "ProposalExecuted",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [{ indexed: true, internalType: "bytes32", name: "proposalId", type: "bytes32" }],
      name: "ProposalCancelled",
      type: "event",
    },
  ],
} as const;

// NFT Collection ABI for deployed collections
export const NFT_COLLECTION_ABI = [
  // Constructor
  {
    inputs: [
      { internalType: "string", name: "_name", type: "string" },
      { internalType: "string", name: "_symbol", type: "string" },
      { internalType: "string", name: "initialBaseURI", type: "string" },
      { internalType: "uint96", name: "_royaltyFee", type: "uint96" },
      { internalType: "address", name: "_royaltyReceiver", type: "address" },
      { internalType: "address", name: "initialOwner", type: "address" },
      { internalType: "uint256", name: "_mintPrice", type: "uint256" },
      { internalType: "uint256", name: "_maxSupply", type: "uint256" },
      { internalType: "address", name: "_factory", type: "address" },
    ],
    stateMutability: "nonpayable",
    type: "constructor",
  },
  // Mint functions
  {
    inputs: [{ internalType: "uint256", name: "amount", type: "uint256" }],
    name: "mint",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "to", type: "address" },
      { internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "ownerMint",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // ERC721 standard functions
  {
    inputs: [],
    name: "name",
    outputs: [{ internalType: "string", name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "symbol",
    outputs: [{ internalType: "string", name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "tokenId", type: "uint256" }],
    name: "tokenURI",
    outputs: [{ internalType: "string", name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "owner", type: "address" }],
    name: "balanceOf",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "tokenId", type: "uint256" }],
    name: "ownerOf",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "to", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "approve",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "operator", type: "address" },
      { internalType: "bool", name: "approved", type: "bool" },
    ],
    name: "setApprovalForAll",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "tokenId", type: "uint256" }],
    name: "getApproved",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "owner", type: "address" },
      { internalType: "address", name: "operator", type: "address" },
    ],
    name: "isApprovedForAll",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "from", type: "address" },
      { internalType: "address", name: "to", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "transferFrom",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "from", type: "address" },
      { internalType: "address", name: "to", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "safeTransferFrom",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "from", type: "address" },
      { internalType: "address", name: "to", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "bytes", name: "data", type: "bytes" },
    ],
    name: "safeTransferFrom",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Royalty functions
  {
    inputs: [
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "uint256", name: "salePrice", type: "uint256" },
    ],
    name: "royaltyInfo",
    outputs: [
      { internalType: "address", name: "receiver", type: "address" },
      { internalType: "uint256", name: "royaltyAmount", type: "uint256" },
    ],
    stateMutability: "view",
    type: "function",
  },
  // Collection state variables
  {
    inputs: [],
    name: "baseURI_",
    outputs: [{ internalType: "string", name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "baseURI",
    outputs: [{ internalType: "string", name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "tokenCounter",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "mintPrice",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "maxSupply",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "mintEnabled",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "whitelistEnabled",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "paused",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "", type: "address" }],
    name: "whitelist",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "factory",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "owner",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "ownerMintedCount",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "MAX_OWNER_MINT",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "MAX_MINT_PER_TX",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  // Admin functions
  {
    inputs: [{ internalType: "string", name: "newURI", type: "string" }],
    name: "setBaseURI",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "bool", name: "enabled", type: "bool" }],
    name: "toggleMinting",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "bool", name: "enabled", type: "bool" }],
    name: "toggleWhitelist",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "account", type: "address" },
      { internalType: "bool", name: "allowed", type: "bool" },
    ],
    name: "updateWhitelist",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // V2: Bulk whitelist function - update multiple addresses in one transaction
  {
    inputs: [
      { internalType: "address[]", name: "accounts", type: "address[]" },
      { internalType: "bool", name: "allowed", type: "bool" },
    ],
    name: "bulkUpdateWhitelist",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "newPrice", type: "uint256" }],
    name: "setMintPrice",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "withdraw",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "getBalance",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  // Events
  {
    anonymous: false,
    inputs: [{ indexed: false, internalType: "bool", name: "enabled", type: "bool" }],
    name: "MintStateUpdated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [{ indexed: false, internalType: "bool", name: "enabled", type: "bool" }],
    name: "WhitelistStateUpdated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [{ indexed: false, internalType: "string", name: "newBaseURI", type: "string" }],
    name: "BaseURIUpdated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "to", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "Withdrawn",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "account", type: "address" },
      { indexed: false, internalType: "bool", name: "whitelisted", type: "bool" },
    ],
    name: "WhitelistUpdated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "minter", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "mintPrice", type: "uint256" },
    ],
    name: "NFTMinted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "from", type: "address" },
      { indexed: true, internalType: "address", name: "to", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "Transfer",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "owner", type: "address" },
      { indexed: true, internalType: "address", name: "approved", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "Approval",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "owner", type: "address" },
      { indexed: true, internalType: "address", name: "operator", type: "address" },
      { indexed: false, internalType: "bool", name: "approved", type: "bool" },
    ],
    name: "ApprovalForAll",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [{ indexed: false, internalType: "uint256", name: "newPrice", type: "uint256" }],
    name: "MintPriceUpdated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "user", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      { indexed: false, internalType: "bool", name: "success", type: "bool" },
    ],
    name: "RefundAttempted",
    type: "event",
  },
] as const;

// Gravity Chain configuration
export const GRAVITY_CHAIN_CONFIG = {
  chainId: 1625,
  name: "Gravity",
  rpcUrl: "https://rpc.gravity.xyz",
  blockExplorer: "https://explorer.gravity.xyz",
  nativeCurrency: {
    name: "G Token",
    symbol: "G",
    decimals: 18,
  },
};

// G Token platform fees (constants in contract)
export const PLATFORM_FEES = {
  DEPLOYMENT_FEE: "1000", // 1000G deployment fee
  COLLECTION_FEE: "500", // 500G collection fee (paid once on first mint)
  NFT_FEE: "50", // 50G per NFT minted
} as const;

// ============================================================
// Marketplace V1 (DEPRECATED - Use V2 for new deployments)
// Marketplace Contract Configuration with V2 Features (Offers, Royalty Splitting)
// ============================================================
export const MARKETPLACE_V1_CONTRACT_ADDRESS = "0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473" as const;

export const MARKETPLACE_V1_ABI = [
  // Constructor
  {
    inputs: [{ internalType: "address", name: "_treasury", type: "address" }],
    stateMutability: "nonpayable",
    type: "constructor",
  },
  // UI-only approval function (actual approval happens via ERC721)
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "approveNFTForMarketplace",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Listing functions
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "uint256", name: "price", type: "uint256" },
      { internalType: "bool", name: "isPrivate", type: "bool" },
      { internalType: "address", name: "allowedBuyer", type: "address" },
    ],
    name: "listNFT",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "delistNFT",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "buyNFT",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  // Auction functions
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "uint256", name: "minBid", type: "uint256" },
      { internalType: "uint256", name: "duration", type: "uint256" },
      { internalType: "bool", name: "isPrivate", type: "bool" },
      { internalType: "address", name: "allowedBidder", type: "address" },
    ],
    name: "createAuction",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "placeBid",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "cancelAuction",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "endAuction",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Withdrawals
  {
    inputs: [],
    name: "withdrawPending",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "to", type: "address" }],
    name: "withdrawDust",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // View functions
  {
    inputs: [],
    name: "getFactoryCollections",
    outputs: [{ internalType: "address[]", name: "", type: "address[]" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "getTokenURI",
    outputs: [{ internalType: "string", name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "getListingWithURI",
    outputs: [
      {
        components: [
          { internalType: "address", name: "collection", type: "address" },
          { internalType: "uint256", name: "tokenId", type: "uint256" },
          { internalType: "address", name: "seller", type: "address" },
          { internalType: "uint256", name: "price", type: "uint256" },
          { internalType: "bool", name: "active", type: "bool" },
          { internalType: "bool", name: "isPrivate", type: "bool" },
          { internalType: "address", name: "allowedBuyer", type: "address" },
        ],
        internalType: "struct LumioMarketplace.Listing",
        name: "listing",
        type: "tuple",
      },
      { internalType: "string", name: "tokenURI", type: "string" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "getAuctionWithURI",
    outputs: [
      {
        components: [
          { internalType: "address", name: "collection", type: "address" },
          { internalType: "uint256", name: "tokenId", type: "uint256" },
          { internalType: "address", name: "seller", type: "address" },
          { internalType: "uint256", name: "minBid", type: "uint256" },
          { internalType: "uint256", name: "highestBid", type: "uint256" },
          { internalType: "address", name: "highestBidder", type: "address" },
          { internalType: "uint256", name: "endTime", type: "uint256" },
          { internalType: "bool", name: "active", type: "bool" },
          { internalType: "bool", name: "isPrivate", type: "bool" },
          { internalType: "address", name: "allowedBidder", type: "address" },
        ],
        internalType: "struct LumioMarketplace.Auction",
        name: "auction",
        type: "tuple",
      },
      { internalType: "string", name: "tokenURI", type: "string" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "collection", type: "address" }],
    name: "getCollectionInfo",
    outputs: [
      { internalType: "string", name: "name", type: "string" },
      { internalType: "string", name: "symbol", type: "string" },
    ],
    stateMutability: "view",
    type: "function",
  },
  // State variables
  {
    inputs: [],
    name: "FACTORY_ADDRESS",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "factory",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "marketplaceFee",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "treasury",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "", type: "address" }],
    name: "allowedCollections",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "", type: "address" }],
    name: "pendingWithdrawals",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "", type: "address" },
      { internalType: "uint256", name: "", type: "uint256" },
    ],
    name: "listings",
    outputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "address", name: "seller", type: "address" },
      { internalType: "uint256", name: "price", type: "uint256" },
      { internalType: "bool", name: "active", type: "bool" },
      { internalType: "bool", name: "isPrivate", type: "bool" },
      { internalType: "address", name: "allowedBuyer", type: "address" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "", type: "address" },
      { internalType: "uint256", name: "", type: "uint256" },
    ],
    name: "auctions",
    outputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "address", name: "seller", type: "address" },
      { internalType: "uint256", name: "minBid", type: "uint256" },
      { internalType: "uint256", name: "highestBid", type: "uint256" },
      { internalType: "address", name: "highestBidder", type: "address" },
      { internalType: "uint256", name: "endTime", type: "uint256" },
      { internalType: "bool", name: "active", type: "bool" },
      { internalType: "bool", name: "isPrivate", type: "bool" },
      { internalType: "address", name: "allowedBidder", type: "address" },
    ],
    stateMutability: "view",
    type: "function",
  },
  // Admin functions
  {
    inputs: [],
    name: "pause",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "unpause",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Events
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "address", name: "owner", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "NFTApproved",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      { indexed: false, internalType: "address", name: "seller", type: "address" },
      { indexed: false, internalType: "uint256", name: "price", type: "uint256" },
      { indexed: false, internalType: "bool", name: "isPrivate", type: "bool" },
    ],
    name: "NFTListed",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      { indexed: false, internalType: "address", name: "buyer", type: "address" },
      { indexed: false, internalType: "uint256", name: "price", type: "uint256" },
    ],
    name: "NFTSold",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "NFTDelisted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "minBid", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "endTime", type: "uint256" },
      { indexed: false, internalType: "bool", name: "isPrivate", type: "bool" },
    ],
    name: "AuctionCreated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      { indexed: false, internalType: "address", name: "bidder", type: "address" },
      { indexed: false, internalType: "uint256", name: "bid", type: "uint256" },
    ],
    name: "BidPlaced",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      { indexed: false, internalType: "address", name: "winner", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "AuctionEnded",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "AuctionCancelled",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "user", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "Withdrawal",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "to", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "AdminDustWithdrawn",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: false, internalType: "bool", name: "allowed", type: "bool" },
    ],
    name: "CollectionAllowed",
    type: "event",
  },
  // V2: Admin functions
  {
    inputs: [{ internalType: "uint256", name: "newFee", type: "uint256" }],
    name: "updateFee",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "newTreasury", type: "address" }],
    name: "updateTreasury",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "bool", name: "allowed", type: "bool" },
    ],
    name: "setCollectionAllowed",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // V2: Royalty Splitting
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "address[]", name: "recipients", type: "address[]" },
      { internalType: "uint256[]", name: "shares", type: "uint256[]" },
    ],
    name: "configureRoyaltySplit",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "getRoyaltySplit",
    outputs: [
      { internalType: "address[]", name: "recipients", type: "address[]" },
      { internalType: "uint256[]", name: "shares", type: "uint256[]" },
    ],
    stateMutability: "view",
    type: "function",
  },
  // V2: Offers System
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "uint256", name: "duration", type: "uint256" },
    ],
    name: "makeOffer",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "uint256", name: "offerIndex", type: "uint256" },
    ],
    name: "acceptOffer",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "uint256", name: "offerIndex", type: "uint256" },
    ],
    name: "cancelOffer",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "getOffers",
    outputs: [
      {
        components: [
          { internalType: "address", name: "collection", type: "address" },
          { internalType: "uint256", name: "tokenId", type: "uint256" },
          { internalType: "address", name: "offeror", type: "address" },
          { internalType: "uint256", name: "offerPrice", type: "uint256" },
          { internalType: "uint256", name: "expiryTime", type: "uint256" },
          { internalType: "bool", name: "active", type: "bool" },
        ],
        internalType: "struct LumioMarketplace.Offer[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  // V2: Collection-Wide Offers
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "quantity", type: "uint256" },
      { internalType: "uint256", name: "duration", type: "uint256" },
    ],
    name: "makeCollectionOffer",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "uint256", name: "offerIndex", type: "uint256" },
    ],
    name: "acceptCollectionOffer",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "offerIndex", type: "uint256" },
    ],
    name: "cancelCollectionOffer",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "collection", type: "address" }],
    name: "getCollectionOffers",
    outputs: [
      {
        components: [
          { internalType: "address", name: "collection", type: "address" },
          { internalType: "address", name: "offeror", type: "address" },
          { internalType: "uint256", name: "offerPrice", type: "uint256" },
          { internalType: "uint256", name: "quantity", type: "uint256" },
          { internalType: "uint256", name: "expiryTime", type: "uint256" },
          { internalType: "bool", name: "active", type: "bool" },
        ],
        internalType: "struct LumioMarketplace.CollectionOffer[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "", type: "address" },
      { internalType: "uint256", name: "", type: "uint256" },
    ],
    name: "offerCount",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  // V2: Original Owners Tracking (for escrowed NFTs)
  {
    inputs: [
      { internalType: "address", name: "", type: "address" },
      { internalType: "uint256", name: "", type: "uint256" },
    ],
    name: "originalOwners",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "address", name: "account", type: "address" },
    ],
    name: "canAcceptOffer",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "", type: "address" },
      { internalType: "address", name: "", type: "address" },
      { internalType: "uint256", name: "", type: "uint256" },
      { internalType: "bytes", name: "", type: "bytes" },
    ],
    name: "onERC721Received",
    outputs: [{ internalType: "bytes4", name: "", type: "bytes4" }],
    stateMutability: "pure",
    type: "function",
  },
  // V2 Events
  {
    anonymous: false,
    inputs: [{ indexed: false, internalType: "uint256", name: "newFee", type: "uint256" }],
    name: "FeeUpdated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, internalType: "address", name: "newTreasury", type: "address" }],
    name: "TreasuryUpdated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      { indexed: false, internalType: "address[]", name: "recipients", type: "address[]" },
      { indexed: false, internalType: "uint256[]", name: "shares", type: "uint256[]" },
    ],
    name: "RoyaltySplitConfigured",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      { indexed: true, internalType: "address", name: "recipient", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "RoyaltyDistributed",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      { indexed: true, internalType: "address", name: "offeror", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "expiryTime", type: "uint256" },
    ],
    name: "OfferMade",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      { indexed: false, internalType: "address", name: "seller", type: "address" },
      { indexed: false, internalType: "address", name: "offeror", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "OfferAccepted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      { indexed: true, internalType: "address", name: "offeror", type: "address" },
    ],
    name: "OfferCancelled",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "address", name: "offeror", type: "address" },
      { indexed: false, internalType: "uint256", name: "price", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "quantity", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "expiryTime", type: "uint256" },
    ],
    name: "CollectionOfferMade",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "collection", type: "address" },
      { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      { indexed: false, internalType: "address", name: "seller", type: "address" },
      { indexed: false, internalType: "address", name: "offeror", type: "address" },
      { indexed: false, internalType: "uint256", name: "price", type: "uint256" },
    ],
    name: "CollectionOfferAccepted",
    type: "event",
  },
] as const;

// ERC20 Token Factory Configuration with Vesting
export const ERC20_FACTORY_CONFIG = {
  address: "0xa36C6E54F71E07dd0558531438d906F4b6aBa80B",
  abi: [
    // Constructor
    {
      inputs: [],
      stateMutability: "nonpayable",
      type: "constructor",
    },
    // State variables
    {
      inputs: [],
      name: "DEPLOYMENT_FEE",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      name: "deployedTokens",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "owner",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    // Main functions
    {
      inputs: [
        { internalType: "string", name: "_name", type: "string" },
        { internalType: "string", name: "_symbol", type: "string" },
        { internalType: "uint8", name: "_decimals", type: "uint8" },
        { internalType: "uint256", name: "_initialSupply", type: "uint256" },
        { internalType: "bool", name: "_mintable", type: "bool" },
        { internalType: "bool", name: "_burnable", type: "bool" },
        { internalType: "bool", name: "_pausable", type: "bool" },
        { internalType: "uint256", name: "_maxSupply", type: "uint256" },
      ],
      name: "createToken",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [],
      name: "getDeployedTokens",
      outputs: [{ internalType: "address[]", name: "", type: "address[]" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "to", type: "address" }],
      name: "withdrawTreasury",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    // Events
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "token", type: "address" },
        { indexed: true, internalType: "address", name: "creator", type: "address" },
        { indexed: false, internalType: "string", name: "name", type: "string" },
        { indexed: false, internalType: "string", name: "symbol", type: "string" },
        { indexed: false, internalType: "uint256", name: "supply", type: "uint256" },
      ],
      name: "TokenDeployed",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "to", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "TreasuryWithdrawn",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "to", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "FeeRefunded",
      type: "event",
    },
    // V2: Vesting Functions
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "address", name: "beneficiary", type: "address" },
        { internalType: "uint256", name: "amount", type: "uint256" },
        { internalType: "uint256", name: "cliff", type: "uint256" },
        { internalType: "uint256", name: "duration", type: "uint256" },
      ],
      name: "createVestingSchedule",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "scheduleId", type: "uint256" }],
      name: "releaseVestedTokens",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "scheduleId", type: "uint256" }],
      name: "revokeVesting",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "scheduleId", type: "uint256" }],
      name: "getVestingSchedule",
      outputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "address", name: "beneficiary", type: "address" },
        { internalType: "uint256", name: "totalAmount", type: "uint256" },
        { internalType: "uint256", name: "released", type: "uint256" },
        { internalType: "uint256", name: "releasable", type: "uint256" },
        { internalType: "bool", name: "revoked", type: "bool" },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "beneficiary", type: "address" }],
      name: "getBeneficiarySchedules",
      outputs: [{ internalType: "uint256[]", name: "", type: "uint256[]" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "vestingScheduleCount",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      name: "vestingSchedules",
      outputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "address", name: "beneficiary", type: "address" },
        { internalType: "uint256", name: "totalAmount", type: "uint256" },
        { internalType: "uint256", name: "startTime", type: "uint256" },
        { internalType: "uint256", name: "cliff", type: "uint256" },
        { internalType: "uint256", name: "duration", type: "uint256" },
        { internalType: "uint256", name: "released", type: "uint256" },
        { internalType: "bool", name: "revoked", type: "bool" },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "treasury",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "newTreasury", type: "address" }],
      name: "updateTreasury",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    // V2: Vesting Events
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "scheduleId", type: "uint256" },
        { indexed: true, internalType: "address", name: "token", type: "address" },
        { indexed: true, internalType: "address", name: "beneficiary", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "duration", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "cliff", type: "uint256" },
      ],
      name: "VestingScheduleCreated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "scheduleId", type: "uint256" },
        { indexed: true, internalType: "address", name: "beneficiary", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "TokensVested",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "scheduleId", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "refundAmount", type: "uint256" },
      ],
      name: "VestingRevoked",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "oldTreasury", type: "address" },
        { indexed: true, internalType: "address", name: "newTreasury", type: "address" },
      ],
      name: "TreasuryUpdated",
      type: "event",
    },
  ],
} as const;

// ============= ERC20 Token Contract ABI (V2 with Vesting, Locking, Governance) =============
export const ERC20_TOKEN_ABI = [
  // Standard ERC20
  {
    inputs: [],
    name: "name",
    outputs: [{ internalType: "string", name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "symbol",
    outputs: [{ internalType: "string", name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "decimals",
    outputs: [{ internalType: "uint8", name: "", type: "uint8" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "totalSupply",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "to", type: "address" },
      { internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "transfer",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "spender", type: "address" },
      { internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "approve",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Mintable
  {
    inputs: [
      { internalType: "address", name: "to", type: "address" },
      { internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "mint",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Burnable
  {
    inputs: [{ internalType: "uint256", name: "amount", type: "uint256" }],
    name: "burn",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Pausable
  {
    inputs: [],
    name: "pause",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "unpause",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // V2: Vesting Functions
  {
    inputs: [
      { internalType: "address", name: "beneficiary", type: "address" },
      { internalType: "uint256", name: "amount", type: "uint256" },
      { internalType: "uint256", name: "cliff", type: "uint256" },
      { internalType: "uint256", name: "duration", type: "uint256" },
    ],
    name: "createVestingSchedule",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "scheduleIndex", type: "uint256" }],
    name: "releaseVestedTokens",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "beneficiary", type: "address" },
      { internalType: "uint256", name: "scheduleIndex", type: "uint256" },
    ],
    name: "getVestingSchedule",
    outputs: [
      { internalType: "uint256", name: "totalAmount", type: "uint256" },
      { internalType: "uint256", name: "startTime", type: "uint256" },
      { internalType: "uint256", name: "cliff", type: "uint256" },
      { internalType: "uint256", name: "duration", type: "uint256" },
      { internalType: "uint256", name: "released", type: "uint256" },
      { internalType: "uint256", name: "releasable", type: "uint256" },
    ],
    stateMutability: "view",
    type: "function",
  },
  // V2: Token Locking Functions
  {
    inputs: [
      { internalType: "uint256", name: "amount", type: "uint256" },
      { internalType: "uint256", name: "duration", type: "uint256" },
    ],
    name: "lockTokens",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "lockId", type: "uint256" }],
    name: "unlockTokens",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "holder", type: "address" },
      { internalType: "uint256", name: "lockId", type: "uint256" },
    ],
    name: "getLock",
    outputs: [
      { internalType: "uint256", name: "amount", type: "uint256" },
      { internalType: "uint256", name: "unlockTime", type: "uint256" },
      { internalType: "bool", name: "withdrawn", type: "bool" },
      { internalType: "bool", name: "canUnlock", type: "bool" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "holder", type: "address" }],
    name: "getLocksCount",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  // V2: Governance Functions
  {
    inputs: [{ internalType: "string", name: "description", type: "string" }],
    name: "createProposal",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "uint256", name: "proposalId", type: "uint256" },
      { internalType: "bool", name: "support", type: "bool" },
    ],
    name: "vote",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "proposalId", type: "uint256" }],
    name: "executeProposal",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "proposalId", type: "uint256" }],
    name: "getProposal",
    outputs: [
      { internalType: "address", name: "proposer", type: "address" },
      { internalType: "string", name: "description", type: "string" },
      { internalType: "uint256", name: "forVotes", type: "uint256" },
      { internalType: "uint256", name: "againstVotes", type: "uint256" },
      { internalType: "uint256", name: "endTime", type: "uint256" },
      { internalType: "bool", name: "executed", type: "bool" },
      { internalType: "bool", name: "passed", type: "bool" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "uint256", name: "proposalId", type: "uint256" },
      { internalType: "address", name: "voter", type: "address" },
    ],
    name: "hasVoted",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "proposalCount",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "PROPOSAL_THRESHOLD",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "VOTING_PERIOD",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  // Events
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "beneficiary", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "startTime", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "cliff", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "duration", type: "uint256" },
    ],
    name: "VestingScheduleCreated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "beneficiary", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "TokensVested",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "holder", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "unlockTime", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "lockId", type: "uint256" },
    ],
    name: "TokensLocked",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "holder", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "lockId", type: "uint256" },
    ],
    name: "TokensUnlocked",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "uint256", name: "proposalId", type: "uint256" },
      { indexed: true, internalType: "address", name: "proposer", type: "address" },
      { indexed: false, internalType: "string", name: "description", type: "string" },
      { indexed: false, internalType: "uint256", name: "endTime", type: "uint256" },
    ],
    name: "ProposalCreated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "voter", type: "address" },
      { indexed: true, internalType: "uint256", name: "proposalId", type: "uint256" },
      { indexed: false, internalType: "bool", name: "support", type: "bool" },
      { indexed: false, internalType: "uint256", name: "votes", type: "uint256" },
    ],
    name: "VoteCast",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, internalType: "uint256", name: "proposalId", type: "uint256" }],
    name: "ProposalExecuted",
    type: "event",
  },
] as const;

// NFT Staking Configuration
export const NFT_STAKING_CONFIG = {
  address: "0x3ec7a20Ec8Fe2e10555193FeFaD01Bf1993EDb54",
  abi: [
    // Constructor
    {
      inputs: [{ internalType: "address", name: "_factory", type: "address" }],
      stateMutability: "nonpayable",
      type: "constructor",
    },
    // Constants
    {
      inputs: [],
      name: "AUTO_UNLOCK_FEE",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "MAX_NFTS_PER_USER",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    // State variables
    {
      inputs: [],
      name: "factory",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "treasury",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "verifiedCollections",
      outputs: [{ internalType: "bool", name: "", type: "bool" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "userStakeCount",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "", type: "address" },
        { internalType: "address", name: "", type: "address" },
        { internalType: "uint256", name: "", type: "uint256" },
      ],
      name: "stakes",
      outputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "staker", type: "address" },
        { internalType: "uint256", name: "startTime", type: "uint256" },
        { internalType: "uint256", name: "unlockTime", type: "uint256" },
        { internalType: "bool", name: "autoUnlock", type: "bool" },
        { internalType: "bool", name: "active", type: "bool" },
      ],
      stateMutability: "view",
      type: "function",
    },
    // Main functions
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "uint256", name: "lockPeriod", type: "uint256" },
        { internalType: "bool", name: "enableAutoUnlock", type: "bool" },
      ],
      name: "stake",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
      ],
      name: "unstake",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    // Admin functions
    {
      inputs: [{ internalType: "address", name: "newTreasury", type: "address" }],
      name: "setTreasury",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "bool", name: "status", type: "bool" },
      ],
      name: "verifyCollection",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "pause",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "unpause",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address payable", name: "to", type: "address" }],
      name: "withdraw",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "owner",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    // Events
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "staker", type: "address" },
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "bool", name: "autoUnlock", type: "bool" },
      ],
      name: "NFTStaked",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "staker", type: "address" },
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      ],
      name: "NFTUnstaked",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "staker", type: "address" },
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "unlockTime", type: "uint256" },
      ],
      name: "AutoUnlockSet",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: false, internalType: "bool", name: "verified", type: "bool" },
      ],
      name: "CollectionVerified",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [{ indexed: true, internalType: "address", name: "newTreasury", type: "address" }],
      name: "TreasuryUpdated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "to", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "Withdrawn",
      type: "event",
    },
  ],
} as const;

// ============================================================
// Open Market V1 Contract Configuration
// Multi-standard NFT marketplace (ERC721 + ERC1155)
// Supports listings, auctions, and offers
// Still operational for existing V1 listings
// ============================================================
export const OPEN_MARKET_V1_CONFIG = {
  address: "0x8Aa4264b11dDceb272DE50CE5792D3B299845184",
  abi: [
    // Constants
    {
      inputs: [],
      name: "LISTING_FEE",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "MAX_ROYALTY_BPS",
      outputs: [{ internalType: "uint16", name: "", type: "uint16" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "MIN_LISTING_DURATION",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "AUCTION_EXTENSION",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "MIN_BID_INCREMENT_BPS",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "CANCELLATION_FEE",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    // Events
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "seller", type: "address" },
        { indexed: true, internalType: "address", name: "token", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "address", name: "payToken", type: "address" },
        { indexed: false, internalType: "uint256", name: "pricePerUnit", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "expiresAt", type: "uint256" },
      ],
      name: "Listed",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "buyer", type: "address" },
        { indexed: true, internalType: "address", name: "token", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "address", name: "payToken", type: "address" },
        { indexed: false, internalType: "uint256", name: "totalPrice", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "quantity", type: "uint256" },
      ],
      name: "Bought",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "seller", type: "address" },
        { indexed: true, internalType: "uint256", name: "listId", type: "uint256" },
      ],
      name: "Canceled",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "listId", type: "uint256" },
        { indexed: true, internalType: "uint256", name: "offerId", type: "uint256" },
        { indexed: true, internalType: "address", name: "buyer", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
        { indexed: false, internalType: "address", name: "payToken", type: "address" },
        { indexed: false, internalType: "uint256", name: "quantity", type: "uint256" },
      ],
      name: "OfferCreated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "listId", type: "uint256" },
        { indexed: true, internalType: "uint256", name: "offerId", type: "uint256" },
        { indexed: true, internalType: "address", name: "buyer", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "quantity", type: "uint256" },
      ],
      name: "OfferAccepted",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "listId", type: "uint256" },
        { indexed: true, internalType: "uint256", name: "offerId", type: "uint256" },
        { indexed: false, internalType: "address", name: "buyer", type: "address" },
      ],
      name: "OfferCancelled",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "seller", type: "address" },
        { indexed: true, internalType: "uint256", name: "auctionId", type: "uint256" },
        { indexed: true, internalType: "address", name: "token", type: "address" },
        { indexed: false, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "minBid", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "endTime", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "AuctionCreated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "auctionId", type: "uint256" },
        { indexed: true, internalType: "address", name: "bidder", type: "address" },
        { indexed: false, internalType: "uint256", name: "bidAmount", type: "uint256" },
      ],
      name: "BidPlaced",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "auctionId", type: "uint256" },
        { indexed: true, internalType: "address", name: "winner", type: "address" },
        { indexed: false, internalType: "uint256", name: "finalBid", type: "uint256" },
      ],
      name: "AuctionEnded",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "seller", type: "address" },
        { indexed: true, internalType: "uint256", name: "auctionId", type: "uint256" },
      ],
      name: "AuctionCanceled",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
      ],
      name: "CollectionVerified",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: false, internalType: "bool", name: "blacklisted", type: "bool" },
      ],
      name: "CollectionBlacklisted",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "user", type: "address" },
        { indexed: false, internalType: "bool", name: "blacklisted", type: "bool" },
      ],
      name: "UserBlacklisted",
      type: "event",
    },
    // View functions
    {
      inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      name: "listings",
      outputs: [
        { internalType: "address payable", name: "seller", type: "address" },
        { internalType: "address", name: "token", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "pricePerUnit", type: "uint256" },
        { internalType: "uint256", name: "amount", type: "uint256" },
        { internalType: "uint256", name: "expiresAt", type: "uint256" },
        { internalType: "uint256", name: "createdAt", type: "uint256" },
        { internalType: "bool", name: "isERC1155", type: "bool" },
        { internalType: "bool", name: "isPrivate", type: "bool" },
        { internalType: "address", name: "allowedBuyer", type: "address" },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      name: "auctions",
      outputs: [
        { internalType: "address payable", name: "seller", type: "address" },
        { internalType: "address", name: "token", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "minBid", type: "uint256" },
        { internalType: "uint256", name: "reservePrice", type: "uint256" },
        { internalType: "uint256", name: "highestBid", type: "uint256" },
        { internalType: "address", name: "highestBidder", type: "address" },
        { internalType: "uint256", name: "endTime", type: "uint256" },
        { internalType: "bool", name: "isERC1155", type: "bool" },
        { internalType: "uint256", name: "amount", type: "uint256" },
        { internalType: "bool", name: "reserveMet", type: "bool" },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "nextListId",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "nextAuctionId",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "verifiedCollections",
      outputs: [{ internalType: "bool", name: "", type: "bool" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "blacklistedCollections",
      outputs: [{ internalType: "bool", name: "", type: "bool" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "blacklistedUsers",
      outputs: [{ internalType: "bool", name: "", type: "bool" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "pendingWithdrawals",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "totalVolume",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "totalFeesCollected",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "collectionVolume",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "collectionFloorPrice",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "owner",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "treasury",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    // Main functions - Listings
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "pricePerUnit", type: "uint256" },
        { internalType: "uint256", name: "amount", type: "uint256" },
        { internalType: "uint256", name: "expiresAt", type: "uint256" },
      ],
      name: "listItem",
      outputs: [{ internalType: "uint256", name: "listId", type: "uint256" }],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "pricePerUnit", type: "uint256" },
        { internalType: "uint256", name: "amount", type: "uint256" },
        { internalType: "uint256", name: "expiresAt", type: "uint256" },
        { internalType: "address", name: "allowedBuyer", type: "address" },
      ],
      name: "listItemPrivate",
      outputs: [{ internalType: "uint256", name: "listId", type: "uint256" }],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "uint256", name: "listId", type: "uint256" },
        { internalType: "uint256", name: "quantity", type: "uint256" },
      ],
      name: "buyItem",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "listId", type: "uint256" }],
      name: "cancelListing",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    // Auctions
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "minBid", type: "uint256" },
        { internalType: "uint256", name: "duration", type: "uint256" },
        { internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "createAuction",
      outputs: [{ internalType: "uint256", name: "auctionId", type: "uint256" }],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "minBid", type: "uint256" },
        { internalType: "uint256", name: "reservePrice", type: "uint256" },
        { internalType: "uint256", name: "duration", type: "uint256" },
        { internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "createAuctionWithReserve",
      outputs: [{ internalType: "uint256", name: "auctionId", type: "uint256" }],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "auctionId", type: "uint256" }],
      name: "placeBid",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "auctionId", type: "uint256" }],
      name: "endAuction",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "auctionId", type: "uint256" }],
      name: "cancelAuction",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    // Offers
    {
      inputs: [
        { internalType: "uint256", name: "listId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "offerAmount", type: "uint256" },
        { internalType: "uint256", name: "quantity", type: "uint256" },
        { internalType: "uint256", name: "duration", type: "uint256" },
      ],
      name: "makeOffer",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "uint256", name: "listId", type: "uint256" },
        { internalType: "uint256", name: "offerIndex", type: "uint256" },
      ],
      name: "acceptOffer",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    // Withdrawals
    {
      inputs: [],
      name: "withdraw",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    // Admin functions
    {
      inputs: [{ internalType: "address", name: "newTreasury", type: "address" }],
      name: "setTreasury",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "collection", type: "address" }],
      name: "verifyCollection",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "bool", name: "isVerified", type: "bool" },
      ],
      name: "setCollectionVerified",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "bool", name: "blacklisted", type: "bool" },
      ],
      name: "setCollectionBlacklist",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "user", type: "address" },
        { internalType: "bool", name: "blacklisted", type: "bool" },
      ],
      name: "setUserBlacklist",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "pause",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "unpause",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "newOwner", type: "address" }],
      name: "transferOwnership",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "renounceOwnership",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "address", name: "to", type: "address" },
        { internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "emergencyWithdraw",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
  ],
} as const;

// ============================================================
// Open Market V2 (Collection Offers Support)
// Deployed on Gravity Chain - adds collection offer functionality
// V1 remains operational at 0x8Aa4264b11dDceb272DE50CE5792D3B299845184
// ============================================================
export const OPEN_MARKET_V2_CONFIG = {
  address: "0x041e455Ab27EDc47b46592dBCEF4f43415029daD",
  abi: [
    // ===== V1 ABI (inherited) =====
    // Constants
    {
      inputs: [],
      name: "LISTING_FEE",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "MAX_ROYALTY_BPS",
      outputs: [{ internalType: "uint16", name: "", type: "uint16" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "MIN_LISTING_DURATION",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "AUCTION_EXTENSION",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "MIN_BID_INCREMENT_BPS",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "CANCELLATION_FEE",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    // Events
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "seller", type: "address" },
        { indexed: true, internalType: "address", name: "token", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "address", name: "payToken", type: "address" },
        { indexed: false, internalType: "uint256", name: "pricePerUnit", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "expiresAt", type: "uint256" },
      ],
      name: "Listed",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "buyer", type: "address" },
        { indexed: true, internalType: "address", name: "token", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "address", name: "payToken", type: "address" },
        { indexed: false, internalType: "uint256", name: "totalPrice", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "quantity", type: "uint256" },
      ],
      name: "Bought",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "seller", type: "address" },
        { indexed: true, internalType: "uint256", name: "listId", type: "uint256" },
      ],
      name: "Canceled",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "listId", type: "uint256" },
        { indexed: true, internalType: "uint256", name: "offerId", type: "uint256" },
        { indexed: true, internalType: "address", name: "buyer", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
        { indexed: false, internalType: "address", name: "payToken", type: "address" },
        { indexed: false, internalType: "uint256", name: "quantity", type: "uint256" },
      ],
      name: "OfferCreated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "listId", type: "uint256" },
        { indexed: true, internalType: "uint256", name: "offerId", type: "uint256" },
        { indexed: true, internalType: "address", name: "buyer", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "quantity", type: "uint256" },
      ],
      name: "OfferAccepted",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "listId", type: "uint256" },
        { indexed: true, internalType: "uint256", name: "offerId", type: "uint256" },
        { indexed: false, internalType: "address", name: "buyer", type: "address" },
      ],
      name: "OfferCancelled",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "seller", type: "address" },
        { indexed: true, internalType: "uint256", name: "auctionId", type: "uint256" },
        { indexed: true, internalType: "address", name: "token", type: "address" },
        { indexed: false, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "minBid", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "endTime", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "AuctionCreated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "auctionId", type: "uint256" },
        { indexed: true, internalType: "address", name: "bidder", type: "address" },
        { indexed: false, internalType: "uint256", name: "bidAmount", type: "uint256" },
      ],
      name: "BidPlaced",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "auctionId", type: "uint256" },
        { indexed: true, internalType: "address", name: "winner", type: "address" },
        { indexed: false, internalType: "uint256", name: "finalBid", type: "uint256" },
      ],
      name: "AuctionEnded",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "seller", type: "address" },
        { indexed: true, internalType: "uint256", name: "auctionId", type: "uint256" },
      ],
      name: "AuctionCanceled",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
      ],
      name: "CollectionVerified",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: false, internalType: "bool", name: "blacklisted", type: "bool" },
      ],
      name: "CollectionBlacklisted",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "user", type: "address" },
        { indexed: false, internalType: "bool", name: "blacklisted", type: "bool" },
      ],
      name: "UserBlacklisted",
      type: "event",
    },
    // V2 Collection Offer Events
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "collectionOfferId", type: "uint256" },
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "address", name: "offeror", type: "address" },
        { indexed: false, internalType: "uint256", name: "offerPrice", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "quantity", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "expiresAt", type: "uint256" },
      ],
      name: "CollectionOfferMade",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "collectionOfferId", type: "uint256" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "address", name: "seller", type: "address" },
      ],
      name: "CollectionOfferAccepted",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "uint256", name: "collectionOfferId", type: "uint256" },
      ],
      name: "CollectionOfferCancelled",
      type: "event",
    },
    // View functions
    {
      inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      name: "listings",
      outputs: [
        { internalType: "address payable", name: "seller", type: "address" },
        { internalType: "address", name: "token", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "pricePerUnit", type: "uint256" },
        { internalType: "uint256", name: "amount", type: "uint256" },
        { internalType: "uint256", name: "expiresAt", type: "uint256" },
        { internalType: "uint256", name: "createdAt", type: "uint256" },
        { internalType: "bool", name: "isERC1155", type: "bool" },
        { internalType: "bool", name: "isPrivate", type: "bool" },
        { internalType: "address", name: "allowedBuyer", type: "address" },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      name: "auctions",
      outputs: [
        { internalType: "address payable", name: "seller", type: "address" },
        { internalType: "address", name: "token", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "minBid", type: "uint256" },
        { internalType: "uint256", name: "reservePrice", type: "uint256" },
        { internalType: "uint256", name: "highestBid", type: "uint256" },
        { internalType: "address", name: "highestBidder", type: "address" },
        { internalType: "uint256", name: "endTime", type: "uint256" },
        { internalType: "bool", name: "isERC1155", type: "bool" },
        { internalType: "uint256", name: "amount", type: "uint256" },
        { internalType: "bool", name: "reserveMet", type: "bool" },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      name: "collectionOffers",
      outputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "address", name: "offeror", type: "address" },
        { internalType: "uint256", name: "offerPrice", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "quantity", type: "uint256" },
        { internalType: "uint256", name: "expiresAt", type: "uint256" },
        { internalType: "bool", name: "active", type: "bool" },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "nextListId",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "nextAuctionId",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "nextCollectionOfferId",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "verifiedCollections",
      outputs: [{ internalType: "bool", name: "", type: "bool" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "blacklistedCollections",
      outputs: [{ internalType: "bool", name: "", type: "bool" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "blacklistedUsers",
      outputs: [{ internalType: "bool", name: "", type: "bool" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "pendingWithdrawals",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "totalVolume",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "totalFeesCollected",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "collectionVolume",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "collectionFloorPrice",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "owner",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "treasury",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    // Main functions - Listings
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "pricePerUnit", type: "uint256" },
        { internalType: "uint256", name: "amount", type: "uint256" },
        { internalType: "uint256", name: "expiresAt", type: "uint256" },
      ],
      name: "listItem",
      outputs: [{ internalType: "uint256", name: "listId", type: "uint256" }],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "pricePerUnit", type: "uint256" },
        { internalType: "uint256", name: "amount", type: "uint256" },
        { internalType: "uint256", name: "expiresAt", type: "uint256" },
        { internalType: "address", name: "allowedBuyer", type: "address" },
      ],
      name: "listItemPrivate",
      outputs: [{ internalType: "uint256", name: "listId", type: "uint256" }],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "uint256", name: "listId", type: "uint256" },
        { internalType: "uint256", name: "quantity", type: "uint256" },
      ],
      name: "buyItem",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "listId", type: "uint256" }],
      name: "cancelListing",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    // Auctions
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "minBid", type: "uint256" },
        { internalType: "uint256", name: "duration", type: "uint256" },
        { internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "createAuction",
      outputs: [{ internalType: "uint256", name: "auctionId", type: "uint256" }],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "minBid", type: "uint256" },
        { internalType: "uint256", name: "reservePrice", type: "uint256" },
        { internalType: "uint256", name: "duration", type: "uint256" },
        { internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "createAuctionWithReserve",
      outputs: [{ internalType: "uint256", name: "auctionId", type: "uint256" }],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "auctionId", type: "uint256" }],
      name: "placeBid",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "auctionId", type: "uint256" }],
      name: "endAuction",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "auctionId", type: "uint256" }],
      name: "cancelAuction",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    // Item Offers (V1)
    {
      inputs: [
        { internalType: "uint256", name: "listId", type: "uint256" },
        { internalType: "address", name: "payToken", type: "address" },
        { internalType: "uint256", name: "offerAmount", type: "uint256" },
        { internalType: "uint256", name: "quantity", type: "uint256" },
        { internalType: "uint256", name: "duration", type: "uint256" },
      ],
      name: "makeOffer",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "uint256", name: "listId", type: "uint256" },
        { internalType: "uint256", name: "offerIndex", type: "uint256" },
      ],
      name: "acceptOffer",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    // ===== V2 COLLECTION OFFER FUNCTIONS =====
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "quantity", type: "uint256" },
        { internalType: "uint256", name: "duration", type: "uint256" },
      ],
      name: "makeCollectionOffer",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "uint256", name: "offerId", type: "uint256" },
      ],
      name: "acceptCollectionOffer",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "offerId", type: "uint256" }],
      name: "cancelCollectionOffer",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "collection", type: "address" }],
      name: "getCollectionOffers",
      outputs: [
        {
          components: [
            { internalType: "address", name: "collection", type: "address" },
            { internalType: "address", name: "offeror", type: "address" },
            { internalType: "uint256", name: "offerPrice", type: "uint256" },
            { internalType: "address", name: "payToken", type: "address" },
            { internalType: "uint256", name: "quantity", type: "uint256" },
            { internalType: "uint256", name: "expiresAt", type: "uint256" },
            { internalType: "bool", name: "active", type: "bool" },
          ],
          internalType: "struct TheOpenMarket.CollectionOffer[]",
          name: "",
          type: "tuple[]",
        },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "offerId", type: "uint256" }],
      name: "getCollectionOfferById",
      outputs: [
        {
          components: [
            { internalType: "address", name: "collection", type: "address" },
            { internalType: "address", name: "offeror", type: "address" },
            { internalType: "uint256", name: "offerPrice", type: "uint256" },
            { internalType: "address", name: "payToken", type: "address" },
            { internalType: "uint256", name: "quantity", type: "uint256" },
            { internalType: "uint256", name: "expiresAt", type: "uint256" },
            { internalType: "bool", name: "active", type: "bool" },
          ],
          internalType: "struct TheOpenMarket.CollectionOffer",
          name: "",
          type: "tuple",
        },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "maxCleanup", type: "uint256" },
      ],
      name: "cleanupExpiredCollectionOffers",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    // Withdrawals
    {
      inputs: [],
      name: "withdraw",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    // Admin functions
    {
      inputs: [{ internalType: "address", name: "newTreasury", type: "address" }],
      name: "setTreasury",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "collection", type: "address" }],
      name: "verifyCollection",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "bool", name: "isVerified", type: "bool" },
      ],
      name: "setCollectionVerified",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "bool", name: "blacklisted", type: "bool" },
      ],
      name: "setCollectionBlacklist",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "user", type: "address" },
        { internalType: "bool", name: "blacklisted", type: "bool" },
      ],
      name: "setUserBlacklist",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "pause",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "unpause",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "newOwner", type: "address" }],
      name: "transferOwnership",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "renounceOwnership",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "token", type: "address" },
        { internalType: "address", name: "to", type: "address" },
        { internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "emergencyWithdraw",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
  ],
} as const;

// ============================================================
// NFT Collection Factory V2 (DEFAULT for new deployments)
// Deployed on Gravity Chain - adds bulkUpdateWhitelist() support
// ============================================================
export const NFT_COLLECTION_FACTORY_V2_CONFIG = {
  address: "0xBB2ae18a5c1321B2952e8b0d80f927b9B5a67926",
  abi: [
    {
      inputs: [{ internalType: "address", name: "_treasury", type: "address" }],
      stateMutability: "nonpayable",
      type: "constructor",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "address", name: "owner", type: "address" },
        { indexed: false, internalType: "string", name: "name", type: "string" },
        { indexed: false, internalType: "string", name: "symbol", type: "string" },
        { indexed: false, internalType: "bool", name: "transferable", type: "bool" },
      ],
      name: "CollectionDeployed",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: false, internalType: "uint256", name: "deploymentFee", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "collectionFee", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "nftFee", type: "uint256" },
      ],
      name: "FeesUpdated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "previousOwner", type: "address" },
        { indexed: true, internalType: "address", name: "newOwner", type: "address" },
      ],
      name: "OwnershipTransferred",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "to", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "RefundProcessed",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [{ indexed: true, internalType: "address", name: "newTreasury", type: "address" }],
      name: "TreasuryUpdated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "to", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "TreasuryWithdrawn",
      type: "event",
    },
    {
      inputs: [],
      name: "collectionFee",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "_amount", type: "uint256" }],
      name: "collectMintFees",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "string", name: "_name", type: "string" },
        { internalType: "string", name: "_symbol", type: "string" },
        { internalType: "string", name: "_baseURI", type: "string" },
        { internalType: "uint96", name: "_royaltyFee", type: "uint96" },
        { internalType: "address", name: "_royaltyReceiver", type: "address" },
        { internalType: "uint256", name: "_mintPrice", type: "uint256" },
        { internalType: "uint256", name: "_maxSupply", type: "uint256" },
        { internalType: "bool", name: "_transferable", type: "bool" },
      ],
      name: "createCollection",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      name: "deployedCollections",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "deploymentFee",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "getDeployedCollections",
      outputs: [{ internalType: "address[]", name: "", type: "address[]" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "nftFee",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "owner",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "renounceOwnership",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "uint256", name: "_deploymentFee", type: "uint256" },
        { internalType: "uint256", name: "_collectionFee", type: "uint256" },
        { internalType: "uint256", name: "_nftFee", type: "uint256" },
      ],
      name: "setFees",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "_treasury", type: "address" }],
      name: "setTreasury",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "newOwner", type: "address" }],
      name: "transferOwnership",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "treasury",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "withdrawTreasury",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
  ],
} as const;

// ============================================================
// NFT Collection Factory V3 (Multi-Phase Minting Support)
// Deployed on Gravity Chain - supports multiple mint phases (OG, WL, Public, custom)
// Each phase has its own: name, price, maxPerWallet, maxSupply, start/end time, allowlist
// Global controls: mintingPaused, globalMaxPerWallet, per-wallet mint tracking
// ============================================================
export const NFT_COLLECTION_FACTORY_V3_CONFIG = {
  address: "0x84dC5408d7f500821f5Ef6ca61d9f2bD0912935B",
  abi: [
    {
      inputs: [{ internalType: "address", name: "_initialTreasury", type: "address" }],
      stateMutability: "nonpayable",
      type: "constructor",
    },
    // Custom errors
    { inputs: [{ internalType: "uint256", name: "required", type: "uint256" }, { internalType: "uint256", name: "provided", type: "uint256" }], name: "InsufficientFee", type: "error" },
    { inputs: [{ internalType: "uint256", name: "expected", type: "uint256" }, { internalType: "uint256", name: "provided", type: "uint256" }], name: "InvalidMintFee", type: "error" },
    { inputs: [], name: "InvalidTreasuryAddress", type: "error" },
    { inputs: [], name: "NoFundsAvailable", type: "error" },
    { inputs: [], name: "NotAuthorized", type: "error" },
    { inputs: [{ internalType: "address", name: "owner", type: "address" }], name: "OwnableInvalidOwner", type: "error" },
    { inputs: [{ internalType: "address", name: "account", type: "address" }], name: "OwnableUnauthorizedAccount", type: "error" },
    { inputs: [], name: "ReentrancyGuardReentrantCall", type: "error" },
    { inputs: [{ internalType: "uint96", name: "royalty", type: "uint96" }], name: "RoyaltyTooHigh", type: "error" },
    { inputs: [], name: "WithdrawFailed", type: "error" },
    // Events
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "address", name: "deployer", type: "address" },
        { indexed: false, internalType: "string", name: "name", type: "string" },
        { indexed: false, internalType: "string", name: "symbol", type: "string" },
        { indexed: false, internalType: "bool", name: "transferable", type: "bool" },
      ],
      name: "CollectionDeployed",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: false, internalType: "uint256", name: "deployFee", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "collFee", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "nftFee", type: "uint256" },
      ],
      name: "FeesUpdated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "previousOwner", type: "address" },
        { indexed: true, internalType: "address", name: "newOwner", type: "address" },
      ],
      name: "OwnershipTransferred",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "user", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
        { indexed: false, internalType: "bool", name: "success", type: "bool" },
      ],
      name: "RefundProcessed",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "oldTreasury", type: "address" },
        { indexed: true, internalType: "address", name: "newTreasury", type: "address" },
      ],
      name: "TreasuryUpdated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "treasury", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "TreasuryWithdrawn",
      type: "event",
    },
    // Functions
    {
      inputs: [{ internalType: "uint256", name: "_amount", type: "uint256" }],
      name: "collectMintFees",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [],
      name: "collectionFee",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [
        { internalType: "string", name: "_name", type: "string" },
        { internalType: "string", name: "_symbol", type: "string" },
        { internalType: "string", name: "_baseURI", type: "string" },
        { internalType: "uint96", name: "_royaltyFee", type: "uint96" },
        { internalType: "address", name: "_royaltyReceiver", type: "address" },
        { internalType: "uint256", name: "_maxSupply", type: "uint256" },
        { internalType: "bool", name: "_transferable", type: "bool" },
      ],
      name: "createCollection",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      name: "deployedCollections",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "deploymentFee",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "getDeployedCollections",
      outputs: [{ internalType: "address[]", name: "", type: "address[]" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "getDeployedCollectionsCount",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "nftFee",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "owner",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "renounceOwnership",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "uint256", name: "_deployFee", type: "uint256" },
        { internalType: "uint256", name: "_collFee", type: "uint256" },
        { internalType: "uint256", name: "_nftFee", type: "uint256" },
      ],
      name: "setFees",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "_treasury", type: "address" }],
      name: "setTreasury",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "newOwner", type: "address" }],
      name: "transferOwnership",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "treasury",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "withdrawTreasury",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
  ],
} as const;

// ============================================================
// NFT Collection V3 ABI (for collections created by Factory V3)
// Multi-phase minting with allowlists and per-wallet tracking
// ============================================================
export const NFT_COLLECTION_V3_ABI = [
  // Phase management
  {
    inputs: [
      { internalType: "string", name: "_name", type: "string" },
      { internalType: "uint256", name: "_price", type: "uint256" },
      { internalType: "uint256", name: "_maxPerWallet", type: "uint256" },
      { internalType: "uint256", name: "_maxSupply", type: "uint256" },
      { internalType: "uint256", name: "_startTime", type: "uint256" },
      { internalType: "uint256", name: "_endTime", type: "uint256" },
      { internalType: "bool", name: "_requiresAllowlist", type: "bool" },
    ],
    name: "createPhase",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "uint256", name: "_phaseId", type: "uint256" },
      { internalType: "string", name: "_name", type: "string" },
      { internalType: "uint256", name: "_price", type: "uint256" },
      { internalType: "uint256", name: "_maxPerWallet", type: "uint256" },
      { internalType: "uint256", name: "_maxSupply", type: "uint256" },
      { internalType: "uint256", name: "_startTime", type: "uint256" },
      { internalType: "uint256", name: "_endTime", type: "uint256" },
      { internalType: "bool", name: "_requiresAllowlist", type: "bool" },
    ],
    name: "updatePhase",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "uint256", name: "_phaseId", type: "uint256" },
      { internalType: "bool", name: "_active", type: "bool" },
    ],
    name: "setPhaseActive",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "uint256[]", name: "_phaseIds", type: "uint256[]" },
      { internalType: "bool[]", name: "_actives", type: "bool[]" },
    ],
    name: "setMultiplePhasesActive",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "uint256", name: "_phaseId", type: "uint256" },
      { internalType: "bool", name: "_requiresAllowlist", type: "bool" },
    ],
    name: "setPhaseAllowlistRequired",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Allowlist management - single address
  {
    inputs: [
      { internalType: "uint256", name: "_phaseId", type: "uint256" },
      { internalType: "address", name: "_account", type: "address" },
      { internalType: "bool", name: "_allowed", type: "bool" },
    ],
    name: "updatePhaseAllowlist",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Allowlist management - bulk (same status for all)
  {
    inputs: [
      { internalType: "uint256", name: "_phaseId", type: "uint256" },
      { internalType: "address[]", name: "_accounts", type: "address[]" },
      { internalType: "bool", name: "_allowed", type: "bool" },
    ],
    name: "bulkUpdatePhaseAllowlist",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Allowlist management - batch (individual statuses per address)
  {
    inputs: [
      { internalType: "uint256", name: "_phaseId", type: "uint256" },
      { internalType: "address[]", name: "_accounts", type: "address[]" },
      { internalType: "bool[]", name: "_statuses", type: "bool[]" },
    ],
    name: "batchUpdatePhaseAllowlist",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Copy allowlist from one phase to another
  {
    inputs: [
      { internalType: "uint256", name: "_fromPhaseId", type: "uint256" },
      { internalType: "uint256", name: "_toPhaseId", type: "uint256" },
      { internalType: "address[]", name: "_accounts", type: "address[]" },
    ],
    name: "copyAllowlist",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Check allowlist status
  {
    inputs: [
      { internalType: "uint256", name: "_phaseId", type: "uint256" },
      { internalType: "address", name: "_account", type: "address" },
    ],
    name: "isOnAllowlist",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  // Minting
  {
    inputs: [
      { internalType: "uint256", name: "_phaseId", type: "uint256" },
      { internalType: "uint256", name: "_amount", type: "uint256" },
    ],
    name: "mintPhase",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "_amount", type: "uint256" }],
    name: "mint",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "_to", type: "address" },
      { internalType: "uint256", name: "_amount", type: "uint256" },
    ],
    name: "ownerMint",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Bulk airdrop
  {
    inputs: [
      { internalType: "address[]", name: "_recipients", type: "address[]" },
      { internalType: "uint256[]", name: "_amounts", type: "uint256[]" },
    ],
    name: "bulkAirdrop",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Burn functions
  {
    inputs: [{ internalType: "uint256", name: "_tokenId", type: "uint256" }],
    name: "burn",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256[]", name: "_tokenIds", type: "uint256[]" }],
    name: "bulkBurn",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Global controls
  {
    inputs: [{ internalType: "bool", name: "_paused", type: "bool" }],
    name: "setMintingPaused",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "_limit", type: "uint256" }],
    name: "setGlobalMaxPerWallet",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // Owner withdrawals and settings
  {
    inputs: [],
    name: "withdraw",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "string", name: "_newURI", type: "string" }],
    name: "setBaseURI",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "_receiver", type: "address" },
      { internalType: "uint96", name: "_feeNumerator", type: "uint96" },
    ],
    name: "setRoyaltyInfo",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // View functions
  {
    inputs: [],
    name: "getPhaseCount",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "_phaseId", type: "uint256" }],
    name: "getPhase",
    outputs: [
      {
        components: [
          { internalType: "string", name: "name", type: "string" },
          { internalType: "uint256", name: "price", type: "uint256" },
          { internalType: "uint256", name: "maxPerWallet", type: "uint256" },
          { internalType: "uint256", name: "maxSupply", type: "uint256" },
          { internalType: "uint256", name: "startTime", type: "uint256" },
          { internalType: "uint256", name: "endTime", type: "uint256" },
          { internalType: "bool", name: "requiresAllowlist", type: "bool" },
          { internalType: "bool", name: "active", type: "bool" },
          { internalType: "uint256", name: "minted", type: "uint256" },
        ],
        internalType: "struct NFTCollectionV3.MintPhase",
        name: "",
        type: "tuple",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getAllPhases",
    outputs: [
      {
        components: [
          { internalType: "string", name: "name", type: "string" },
          { internalType: "uint256", name: "price", type: "uint256" },
          { internalType: "uint256", name: "maxPerWallet", type: "uint256" },
          { internalType: "uint256", name: "maxSupply", type: "uint256" },
          { internalType: "uint256", name: "startTime", type: "uint256" },
          { internalType: "uint256", name: "endTime", type: "uint256" },
          { internalType: "bool", name: "requiresAllowlist", type: "bool" },
          { internalType: "bool", name: "active", type: "bool" },
          { internalType: "uint256", name: "minted", type: "uint256" },
        ],
        internalType: "struct NFTCollectionV3.MintPhase[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_user", type: "address" }],
    name: "getUserMintStatus",
    outputs: [
      { internalType: "uint256[]", name: "phaseIds", type: "uint256[]" },
      { internalType: "uint256[]", name: "mintedInPhase", type: "uint256[]" },
      { internalType: "uint256", name: "totalMinted", type: "uint256" },
      { internalType: "uint256", name: "remainingGlobal", type: "uint256" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "_user", type: "address" },
      { internalType: "uint256", name: "_amount", type: "uint256" },
    ],
    name: "getEligiblePhases",
    outputs: [
      { internalType: "uint256[]", name: "phaseIds", type: "uint256[]" },
      { internalType: "string[]", name: "names", type: "string[]" },
      { internalType: "uint256[]", name: "prices", type: "uint256[]" },
      { internalType: "uint256[]", name: "remainingAmounts", type: "uint256[]" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_user", type: "address" }],
    name: "findBestPhase",
    outputs: [
      { internalType: "uint256", name: "phaseId", type: "uint256" },
      { internalType: "bool", name: "found", type: "bool" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "mintingPaused",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "globalMaxPerWallet",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_user", type: "address" }],
    name: "totalMintedByWallet",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "uint256", name: "_phaseId", type: "uint256" },
      { internalType: "address", name: "_user", type: "address" },
    ],
    name: "phaseMintedByWallet",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "uint256", name: "_phaseId", type: "uint256" },
      { internalType: "address", name: "_user", type: "address" },
    ],
    name: "getUserPhaseMintCount",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_user", type: "address" }],
    name: "getUserTotalMintCount",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_user", type: "address" }],
    name: "getUserRemainingMints",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  // Standard NFT functions (ERC721)
  {
    inputs: [],
    name: "maxSupply",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "tokenCounter",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "transferable",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "factory",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  // Events
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "uint256", name: "phaseId", type: "uint256" },
      { indexed: false, internalType: "string", name: "name", type: "string" },
      { indexed: false, internalType: "uint256", name: "price", type: "uint256" },
      { indexed: false, internalType: "bool", name: "requiresAllowlist", type: "bool" },
    ],
    name: "PhaseCreated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "uint256", name: "phaseId", type: "uint256" },
      { indexed: false, internalType: "string", name: "name", type: "string" },
      { indexed: false, internalType: "uint256", name: "price", type: "uint256" },
      { indexed: false, internalType: "bool", name: "requiresAllowlist", type: "bool" },
    ],
    name: "PhaseUpdated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "uint256", name: "phaseId", type: "uint256" },
      { indexed: false, internalType: "bool", name: "active", type: "bool" },
    ],
    name: "PhaseActiveChanged",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "uint256", name: "phaseId", type: "uint256" },
    ],
    name: "AllowlistUpdated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "minter", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "NFTMinted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [{ indexed: false, internalType: "bool", name: "paused", type: "bool" }],
    name: "MintingPausedChanged",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [{ indexed: false, internalType: "uint256", name: "limit", type: "uint256" }],
    name: "GlobalMaxPerWalletChanged",
    type: "event",
  },
  // BulkMinted event - emitted when NFTs are minted
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "minter", type: "address" },
      { indexed: false, internalType: "uint256", name: "startTokenId", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "phaseId", type: "uint256" },
    ],
    name: "BulkMinted",
    type: "event",
  },
] as const;

// ============================================================
// Lumio Marketplace V2 (Third marketplace alongside V1 + Open Market)
// Supports offers, collection offers, royalty splitting, multi-factory
// NOTE: Add V1 Factory (0xB1d1143d1b693b348c3b60936b27F4B24D68D131) via addFactory()
// ============================================================
export const MARKETPLACE_V2_CONFIG = {
  address: "0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140",
  abi: [
    {
      inputs: [{ internalType: "address", name: "_treasury", type: "address" }],
      stateMutability: "nonpayable",
      type: "constructor",
    },
    // Events
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "address", name: "bidder", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "AuctionBidPlaced",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      ],
      name: "AuctionCancelled",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "address", name: "seller", type: "address" },
        { indexed: false, internalType: "uint256", name: "startingPrice", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "endTime", type: "uint256" },
      ],
      name: "AuctionCreated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "address", name: "winner", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "AuctionEnded",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: false, internalType: "bool", name: "allowed", type: "bool" },
      ],
      name: "CollectionAllowedChanged",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "address", name: "offerer", type: "address" },
        { indexed: false, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "price", type: "uint256" },
      ],
      name: "CollectionOfferAccepted",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "address", name: "offerer", type: "address" },
      ],
      name: "CollectionOfferCancelled",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "address", name: "offerer", type: "address" },
        { indexed: false, internalType: "uint256", name: "pricePerItem", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "quantity", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "expiryTime", type: "uint256" },
      ],
      name: "CollectionOfferMade",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [{ indexed: true, internalType: "address", name: "factory", type: "address" }],
      name: "FactoryAdded",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [{ indexed: true, internalType: "address", name: "factory", type: "address" }],
      name: "FactoryRemoved",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [{ indexed: false, internalType: "uint256", name: "newFee", type: "uint256" }],
      name: "FeeUpdated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
      ],
      name: "NFTDelisted",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "address", name: "seller", type: "address" },
        { indexed: false, internalType: "uint256", name: "price", type: "uint256" },
        { indexed: false, internalType: "bool", name: "isPrivate", type: "bool" },
      ],
      name: "NFTListed",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: false, internalType: "address", name: "buyer", type: "address" },
        { indexed: false, internalType: "uint256", name: "price", type: "uint256" },
      ],
      name: "NFTSold",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: true, internalType: "address", name: "offerer", type: "address" },
        { indexed: false, internalType: "uint256", name: "price", type: "uint256" },
      ],
      name: "OfferAccepted",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: true, internalType: "address", name: "offerer", type: "address" },
      ],
      name: "OfferCancelled",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: true, internalType: "address", name: "offerer", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
        { indexed: false, internalType: "uint256", name: "expiryTime", type: "uint256" },
      ],
      name: "OfferMade",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "previousOwner", type: "address" },
        { indexed: true, internalType: "address", name: "newOwner", type: "address" },
      ],
      name: "OwnershipTransferred",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [{ indexed: false, internalType: "address", name: "account", type: "address" }],
      name: "Paused",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [
        { indexed: true, internalType: "address", name: "collection", type: "address" },
        { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
        { indexed: true, internalType: "address", name: "recipient", type: "address" },
        { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
      ],
      name: "RoyaltyPaid",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [{ indexed: true, internalType: "address", name: "newTreasury", type: "address" }],
      name: "TreasuryUpdated",
      type: "event",
    },
    {
      anonymous: false,
      inputs: [{ indexed: false, internalType: "address", name: "account", type: "address" }],
      name: "Unpaused",
      type: "event",
    },
    // Read functions
    {
      inputs: [],
      name: "LEGACY_FACTORY_ADDRESS",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "allowedCollections",
      outputs: [{ internalType: "bool", name: "", type: "bool" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "", type: "address" },
        { internalType: "uint256", name: "", type: "uint256" },
      ],
      name: "auctions",
      outputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address payable", name: "seller", type: "address" },
        { internalType: "uint256", name: "startingPrice", type: "uint256" },
        { internalType: "uint256", name: "highestBid", type: "uint256" },
        { internalType: "address payable", name: "highestBidder", type: "address" },
        { internalType: "uint256", name: "endTime", type: "uint256" },
        { internalType: "bool", name: "active", type: "bool" },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      name: "factories",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "getFactories",
      outputs: [{ internalType: "address[]", name: "", type: "address[]" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "_factory", type: "address" }],
      name: "getFactoryCollections",
      outputs: [{ internalType: "address[]", name: "", type: "address[]" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "getAllFactoryCollections",
      outputs: [{ internalType: "address[]", name: "", type: "address[]" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "collection", type: "address" }],
      name: "getCollectionOffers",
      outputs: [
        {
          components: [
            { internalType: "address", name: "collection", type: "address" },
            { internalType: "address", name: "offeror", type: "address" },
            { internalType: "uint256", name: "offerPrice", type: "uint256" },
            { internalType: "uint256", name: "quantity", type: "uint256" },
            { internalType: "uint256", name: "expiryTime", type: "uint256" },
            { internalType: "bool", name: "active", type: "bool" },
          ],
          internalType: "struct LumioMarketplaceV2.CollectionOffer[]",
          name: "",
          type: "tuple[]",
        },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
      ],
      name: "getOffers",
      outputs: [
        {
          components: [
            { internalType: "address", name: "collection", type: "address" },
            { internalType: "uint256", name: "tokenId", type: "uint256" },
            { internalType: "address", name: "offeror", type: "address" },
            { internalType: "uint256", name: "offerPrice", type: "uint256" },
            { internalType: "uint256", name: "expiryTime", type: "uint256" },
            { internalType: "bool", name: "active", type: "bool" },
          ],
          internalType: "struct LumioMarketplaceV2.Offer[]",
          name: "",
          type: "tuple[]",
        },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
      ],
      name: "getRoyaltySplit",
      outputs: [
        { internalType: "address[]", name: "recipients", type: "address[]" },
        { internalType: "uint256[]", name: "shares", type: "uint256[]" },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "isFactory",
      outputs: [{ internalType: "bool", name: "", type: "bool" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "legacyFactory",
      outputs: [{ internalType: "contract INFTCollectionFactory", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "", type: "address" },
        { internalType: "uint256", name: "", type: "uint256" },
      ],
      name: "listings",
      outputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address payable", name: "seller", type: "address" },
        { internalType: "uint256", name: "price", type: "uint256" },
        { internalType: "bool", name: "active", type: "bool" },
        { internalType: "bool", name: "isPrivate", type: "bool" },
        { internalType: "address", name: "allowedBuyer", type: "address" },
      ],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "marketplaceFee",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "", type: "address" },
        { internalType: "uint256", name: "", type: "uint256" },
      ],
      name: "offerCount",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "", type: "address" },
        { internalType: "uint256", name: "", type: "uint256" },
      ],
      name: "originalOwners",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "owner",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "paused",
      outputs: [{ internalType: "bool", name: "", type: "bool" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "pendingWithdrawals",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
    {
      inputs: [],
      name: "treasury",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function",
    },
    // Write functions
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "uint256", name: "offerIndex", type: "uint256" },
      ],
      name: "acceptOffer",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "uint256", name: "offerIndex", type: "uint256" },
      ],
      name: "acceptCollectionOffer",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "_factory", type: "address" }],
      name: "addFactory",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address[]", name: "collections", type: "address[]" },
        { internalType: "bool", name: "allowed", type: "bool" },
      ],
      name: "bulkSetCollectionAllowed",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
      ],
      name: "buyNFT",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
      ],
      name: "cancelAuction",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "offerIndex", type: "uint256" },
      ],
      name: "cancelCollectionOffer",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "uint256", name: "offerIndex", type: "uint256" },
      ],
      name: "cancelOffer",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "address[]", name: "recipients", type: "address[]" },
        { internalType: "uint256[]", name: "shares", type: "uint256[]" },
      ],
      name: "configureRoyaltySplit",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "uint256", name: "startingPrice", type: "uint256" },
        { internalType: "uint256", name: "duration", type: "uint256" },
      ],
      name: "createAuction",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
      ],
      name: "delistNFT",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
      ],
      name: "endAuction",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "uint256", name: "price", type: "uint256" },
        { internalType: "bool", name: "isPrivate", type: "bool" },
        { internalType: "address", name: "allowedBuyer", type: "address" },
      ],
      name: "listNFT",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "quantity", type: "uint256" },
        { internalType: "uint256", name: "duration", type: "uint256" },
      ],
      name: "makeCollectionOffer",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "uint256", name: "duration", type: "uint256" },
      ],
      name: "makeOffer",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "", type: "address" },
        { internalType: "address", name: "", type: "address" },
        { internalType: "uint256", name: "", type: "uint256" },
        { internalType: "bytes", name: "", type: "bytes" },
      ],
      name: "onERC721Received",
      outputs: [{ internalType: "bytes4", name: "", type: "bytes4" }],
      stateMutability: "pure",
      type: "function",
    },
    {
      inputs: [],
      name: "pause",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "uint256", name: "tokenId", type: "uint256" },
      ],
      name: "placeBid",
      outputs: [],
      stateMutability: "payable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "_factory", type: "address" }],
      name: "removeFactory",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "renounceOwnership",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [
        { internalType: "address", name: "collection", type: "address" },
        { internalType: "bool", name: "allowed", type: "bool" },
      ],
      name: "setCollectionAllowed",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "newOwner", type: "address" }],
      name: "transferOwnership",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "unpause",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "uint256", name: "newFee", type: "uint256" }],
      name: "updateFee",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "newTreasury", type: "address" }],
      name: "updateTreasury",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [{ internalType: "address", name: "to", type: "address" }],
      name: "withdrawDust",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
    {
      inputs: [],
      name: "withdrawPending",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function",
    },
  ],
} as const;

// ============================================================
// BACKWARDS COMPATIBILITY ALIASES
// Factory: V2 is default for NEW deployments
// Marketplace: V2 is now default (V1 + V2 collections use V2 marketplace)
// V2 marketplace has V1 factory added via addFactory() - supports both
// Open Market: V2 is now default (supports collection offers)
// ============================================================
export const NFT_COLLECTION_FACTORY_CONFIG = NFT_COLLECTION_FACTORY_V2_CONFIG;
export const MARKETPLACE_CONTRACT_ADDRESS = MARKETPLACE_V2_CONFIG.address;
export const MARKETPLACE_ABI = MARKETPLACE_V2_CONFIG.abi;
export const OPEN_MARKET_CONFIG = OPEN_MARKET_V2_CONFIG;
export const OPEN_MARKET_ADDRESS = OPEN_MARKET_V2_CONFIG.address;
export const OPEN_MARKET_ABI = OPEN_MARKET_V2_CONFIG.abi;

// ============================================================
// OPEN MARKET V1/V2 HELPER
// Use this to get the correct contract config based on marketplace_contract from DB
// ============================================================
export const OPEN_MARKET_V1_ADDRESS = OPEN_MARKET_V1_CONFIG.address;
export const OPEN_MARKET_V2_ADDRESS = OPEN_MARKET_V2_CONFIG.address;

/**
 * Get the correct Open Market config based on contract address
 * Used for V1/V2 interoperability - old listings use V1, new use V2
 */
export function getOpenMarketConfig(marketplaceContract?: string | null) {
  // If marketplace_contract matches V1, use V1 config
  if (marketplaceContract?.toLowerCase() === OPEN_MARKET_V1_ADDRESS.toLowerCase()) {
    return OPEN_MARKET_V1_CONFIG;
  }
  // Default to V2 (new listings, or null/undefined marketplace_contract)
  return OPEN_MARKET_V2_CONFIG;
}

// ============================================================
// MONAD CHAIN CONTRACT ADDRESSES (Chain ID: 143)
// Monad uses V3 factory flow for multi-phase minting.
// ============================================================
export const MONAD_CONTRACTS = {
  NFT_COLLECTION_FACTORY: '0xbCB77542c7112bBa84d72b9feb51F547c00DE946' as const,
  NFT_COLLECTION_FACTORY_V3: '0xbCB77542c7112bBa84d72b9feb51F547c00DE946' as const,
  MARKETPLACE: '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc' as const,
  // LaunchpadFactoryV3 (audit-final)
  LAUNCHPAD: '0xA149a3181022C4b5dDB432Ab2B6c36fDed6b0654' as const,
  QUICKSWAP: '0x79Fd013D73a75b71334b6Fe810b2b54aA08F9F01' as const,
  OPEN_MARKET: '0x8411e3218a175A75C0Ad1E142fF691d306f10821' as const,
} as const;

// Gravity launchpad + quickswap (V3)
export const GRAVITY_LAUNCHPAD_V3 = '0x32A4AD95C43b387709A9C7DdA5105a07d4Db1686' as const;
// Legacy LaunchpadFactory on Gravity (deploy + presale, pre-V3)
export const GRAVITY_LAUNCHPAD_LEGACY =
  ((import.meta.env.VITE_GRAVITY_LAUNCHPAD_LEGACY_ADDRESS as string | undefined) ||
    '0xB112052cD8dFD98BC11beA0BF42f1edf1dA08225') as `0x${string}`;
export const GRAVITY_QUICKSWAP = '0x670915018bc6714B646009c33aB5c438d765024f' as const;

// ============================================================
// MULTI-CHAIN CONTRACT GETTERS
// Returns the correct contract address + ABI for the connected chain
// ============================================================

import { gravityChain, baseChain, monadChain } from './chains';

/** Get NFT Collection Factory config for a given chain */
export function getFactoryConfigForChain(chainId: number | undefined) {
  switch (chainId) {
    case monadChain.id:
      return {
        address: MONAD_CONTRACTS.NFT_COLLECTION_FACTORY as `0x${string}`,
        abi: NFT_COLLECTION_FACTORY_V2_CONFIG.abi, // Same ABI
        nativeCurrency: 'MON',
      };
    case gravityChain.id:
    default:
      return {
        address: NFT_COLLECTION_FACTORY_V2_CONFIG.address as `0x${string}`,
        abi: NFT_COLLECTION_FACTORY_V2_CONFIG.abi,
        nativeCurrency: 'G',
      };
  }
}

/** Get NFT Collection Factory V3 config for a given chain */
export function getFactoryV3ConfigForChain(chainId: number | undefined) {
  switch (chainId) {
    case monadChain.id:
      return {
        address: MONAD_CONTRACTS.NFT_COLLECTION_FACTORY_V3 as `0x${string}`,
        abi: NFT_COLLECTION_FACTORY_V3_CONFIG.abi,
        nativeCurrency: 'MON',
      };
    case gravityChain.id:
    default:
      return {
        address: NFT_COLLECTION_FACTORY_V3_CONFIG.address as `0x${string}`,
        abi: NFT_COLLECTION_FACTORY_V3_CONFIG.abi,
        nativeCurrency: 'G',
      };
  }
}

/** Get Marketplace config for a given chain */
export function getMarketplaceConfigForChain(chainId: number | undefined) {
  switch (chainId) {
    case monadChain.id:
      return {
        address: MONAD_CONTRACTS.MARKETPLACE as `0x${string}`,
        abi: MARKETPLACE_V2_CONFIG.abi, // Same ABI
        nativeCurrency: 'MON',
      };
    case gravityChain.id:
    default:
      return {
        address: MARKETPLACE_V2_CONFIG.address as `0x${string}`,
        abi: MARKETPLACE_V2_CONFIG.abi,
        nativeCurrency: 'G',
      };
  }
}

/** Get Open Market config for a given chain */
export function getOpenMarketConfigForChain(chainId: number | undefined) {
  switch (chainId) {
    case monadChain.id:
      return {
        address: MONAD_CONTRACTS.OPEN_MARKET as `0x${string}`,
        abi: OPEN_MARKET_V2_CONFIG.abi, // Same ABI
        nativeCurrency: 'MON',
      };
    case gravityChain.id:
    default:
      return {
        address: OPEN_MARKET_V2_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_V2_CONFIG.abi,
        nativeCurrency: 'G',
      };
  }
}

/** Get Launchpad Factory config for a given chain */
export function getLaunchpadConfigForChain(chainId: number | undefined) {
  switch (chainId) {
    case monadChain.id:
      return {
        address: MONAD_CONTRACTS.LAUNCHPAD as `0x${string}`,
        nativeCurrency: 'MON',
      };
    case gravityChain.id:
    default:
      return {
        address: GRAVITY_LAUNCHPAD_V3 as `0x${string}`,
        nativeCurrency: 'G',
      };
  }
}

/** Get QuickSwap config for a given chain */
export function getQuickSwapConfigForChain(chainId: number | undefined) {
  switch (chainId) {
    case monadChain.id:
      return { address: MONAD_CONTRACTS.QUICKSWAP as `0x${string}`, nativeCurrency: 'MON' };
    case gravityChain.id:
    default:
      return { address: GRAVITY_QUICKSWAP as `0x${string}`, nativeCurrency: 'G' };
  }
}

/** Detect chain ID from a launchpad factory address */
export function getChainIdFromFactoryAddress(factoryAddress: string | null | undefined): number {
  if (!factoryAddress) return gravityChain.id;
  const lower = factoryAddress.toLowerCase();
  if (lower === MONAD_CONTRACTS.LAUNCHPAD.toLowerCase()) return monadChain.id;
  if (lower === MONAD_CONTRACTS.QUICKSWAP.toLowerCase()) return monadChain.id;
  if (lower === GRAVITY_LAUNCHPAD_V3.toLowerCase()) return gravityChain.id;
  if (lower === GRAVITY_LAUNCHPAD_LEGACY.toLowerCase()) return gravityChain.id;
  return gravityChain.id;
}


