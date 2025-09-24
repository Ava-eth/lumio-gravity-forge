// Contract configuration for TestNFT - Production Ready
export const TEST_NFT_CONFIG = {
  address: "0x1234567890123456789012345678901234567890", // Configured test contract address
  abi: [
    {
      "inputs": [
        {"internalType": "string", "name": "name", "type": "string"},
        {"internalType": "string", "name": "symbol", "type": "string"},
        {"internalType": "uint256", "name": "_maxSupply", "type": "uint256"},
        {"internalType": "uint256", "name": "_mintPrice", "type": "uint256"},
        {"internalType": "address", "name": "_royaltyRecipient", "type": "address"},
        {"internalType": "uint96", "name": "_royaltyFee", "type": "uint96"}
      ],
      "stateMutability": "nonpayable",
      "type": "constructor"
    },
    {
      "inputs": [{"internalType": "string", "name": "tokenURI", "type": "string"}],
      "name": "mintNFT",
      "outputs": [],
      "stateMutability": "payable",
      "type": "function"
    },
    {
      "inputs": [
        {"internalType": "uint256", "name": "amount", "type": "uint256"},
        {"internalType": "string", "name": "baseURI", "type": "string"}
      ],
      "name": "mintBatch",
      "outputs": [],
      "stateMutability": "payable",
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
      "name": "isMintEnabled",
      "outputs": [{"internalType": "bool", "name": "", "type": "bool"}],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "totalSupply",
      "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "anonymous": false,
      "inputs": [
        {"indexed": true, "internalType": "address", "name": "minter", "type": "address"},
        {"indexed": false, "internalType": "uint256", "name": "tokenId", "type": "uint256"}
      ],
      "name": "NFTMinted",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {"indexed": true, "internalType": "address", "name": "minter", "type": "address"},
        {"indexed": false, "internalType": "uint256[]", "name": "tokenIds", "type": "uint256[]"}
      ],
      "name": "BatchMinted",
      "type": "event"
    }
  ]
} as const;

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

// G Token mint fees
export const MINT_FEES = {
  SINGLE_NFT: "30", // 30G tokens
  COLLECTION: "90", // 90G tokens
} as const;