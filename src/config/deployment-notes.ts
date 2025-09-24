// Setup instructions and deployment notes

/*
 * DEPLOYMENT SETUP INSTRUCTIONS
 * =============================
 * 
 * 1. Deploy the TestNFT contract with the following parameters:
 *    - name: "Your NFT Collection Name"
 *    - symbol: "SYMBOL" 
 *    - maxSupply: 10000 (or desired max supply)
 *    - mintPrice: 1000000000000000 (0.001 ETH in wei)
 *    - royaltyRecipient: your wallet address
 *    - royaltyFee: 500 (5% royalty in basis points)
 * 
 * 2. Update the contract address in src/config/contracts.ts
 *    Replace "0x..." with your deployed contract address
 * 
 * 3. Optional: Set up Pinata for IPFS storage:
 *    - Get API keys from https://pinata.cloud/
 *    - Update PINATA_API_KEY and PINATA_SECRET in src/services/ipfs.ts
 * 
 * 4. Test the minting interface:
 *    - Connect your wallet
 *    - Upload a file (max 5MB)
 *    - Fill in NFT details
 *    - Click "Mint NFT"
 * 
 * EXAMPLE DEPLOYMENT COMMAND:
 * npx hardhat run scripts/deploy-testnft.ts --network gravity
 */

export const DEPLOYMENT_NOTES = {
  contractName: "TestNFT",
  network: "Gravity Chain",
  requiredGas: "~200,000 gas per mint",
  features: [
    "ERC721 with URI storage",
    "Configurable mint price", 
    "Maximum supply limit",
    "EIP-2981 royalty support",
    "Batch minting capability",
    "Owner controls (price, enabled/disabled)"
  ],
  security: [
    "Reentrancy protection",
    "Owner-only admin functions",
    "Input validation",
    "Safe math operations"
  ]
} as const;