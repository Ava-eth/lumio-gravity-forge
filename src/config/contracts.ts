// NFT Collection Factory Configuration - Updated for new deployment
export const NFT_COLLECTION_FACTORY_CONFIG = {
  address: "0xf654Fdf75F0780F57eE03B6Ff34feE8CC83744B0",
  abi: [
    {
      "inputs": [
        {"internalType": "string", "name": "_name", "type": "string"},
        {"internalType": "string", "name": "_symbol", "type": "string"},
        {"internalType": "uint256", "name": "_maxSupply", "type": "uint256"},
        {"internalType": "uint256", "name": "_mintPrice", "type": "uint256"},
        {"internalType": "uint256", "name": "_royaltyFee", "type": "uint256"},
        {"internalType": "address", "name": "_royaltyRecipient", "type": "address"}
      ],
      "name": "deployNFTContract",
      "outputs": [{"internalType": "address", "name": "", "type": "address"}],
      "stateMutability": "payable",
      "type": "function"
    },
    {
      "inputs": [{"internalType": "address", "name": "user", "type": "address"}],
      "name": "getUserContracts",
      "outputs": [{"internalType": "address[]", "name": "", "type": "address[]"}],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "deploymentFee",
      "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "treasury",
      "outputs": [{"internalType": "address", "name": "", "type": "address"}],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "anonymous": false,
      "inputs": [
        {"indexed": true, "internalType": "address", "name": "creator", "type": "address"},
        {"indexed": true, "internalType": "address", "name": "contractAddress", "type": "address"},
        {"indexed": false, "internalType": "string", "name": "name", "type": "string"},
        {"indexed": false, "internalType": "string", "name": "symbol", "type": "string"},
        {"indexed": false, "internalType": "uint256", "name": "maxSupply", "type": "uint256"},
        {"indexed": false, "internalType": "uint256", "name": "mintPrice", "type": "uint256"},
        {"indexed": false, "internalType": "uint256", "name": "royaltyFee", "type": "uint256"}
      ],
      "name": "ContractDeployed",
      "type": "event"
    }
  ]
} as const;

// NFT Collection ABI for deployed collections
export const NFT_COLLECTION_ABI = [
  {
    "inputs": [{"internalType": "uint256", "name": "amount", "type": "uint256"}],
    "name": "mint",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "platformMintFee",
    "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {"internalType": "address", "name": "to", "type": "address"},
      {"internalType": "uint256", "name": "amount", "type": "uint256"}
    ],
    "name": "ownerMint",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "mintPrice",
    "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "maxSupply",
    "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "tokenCounter",
    "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "mintEnabled",
    "outputs": [{"internalType": "bool", "name": "", "type": "bool"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "whitelistEnabled",
    "outputs": [{"internalType": "bool", "name": "", "type": "bool"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{"internalType": "address", "name": "", "type": "address"}],
    "name": "whitelist",
    "outputs": [{"internalType": "bool", "name": "", "type": "bool"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{"internalType": "bool", "name": "enabled", "type": "bool"}],
    "name": "toggleMinting",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{"internalType": "bool", "name": "enabled", "type": "bool"}],
    "name": "toggleWhitelist",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {"internalType": "address", "name": "account", "type": "address"},
      {"internalType": "bool", "name": "allowed", "type": "bool"}
    ],
    "name": "updateWhitelist",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{"internalType": "uint256", "name": "newPrice", "type": "uint256"}],
    "name": "setMintPrice",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{"internalType": "string", "name": "newURI", "type": "string"}],
    "name": "setBaseURI",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{"internalType": "address payable", "name": "to", "type": "address"}],
    "name": "withdraw",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "owner",
    "outputs": [{"internalType": "address", "name": "", "type": "address"}],
    "stateMutability": "view",
    "type": "function"
  }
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
    decimals: 18
  }
};

// G Token mint fees (platform fees)
export const MINT_FEES = {
  SINGLE_NFT: "50", // 50G tokens per NFT minted
  COLLECTION: "500", // 500G tokens collection deployment fee
} as const;