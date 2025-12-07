import { HardhatUserConfig } from "hardhat/config";
// Note: Using Hardhat v3, toolbox not yet compatible
// Import individual plugins as needed

import { HardhatUserConfig } from "hardhat/config";
// Note: Using Hardhat v3, toolbox not yet compatible
// Import individual plugins as needed

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.21", // Updated to match contracts
    settings: {
      optimizer: {
        enabled: true,
        runs: 50, // Low runs for smaller contract size (NFTCollectionFactoryV2)
      },
      viaIR: true, // Enable IR-based code generation to fix stack too deep errors
    },
  },
  networks: {
    gravity: {
      type: "http" as const,
      url: "https://rpc.gravity.xyz",
      chainId: 1625,
      accounts: process.env.PRIVATE_KEY !== undefined ? [process.env.PRIVATE_KEY] : [],
    },
    localhost: {
      type: "edr-simulated" as const,
    },
  },
  // Etherscan verification (requires hardhat-verify plugin)
  // etherscan: {
  //   apiKey: {
  //     gravity: "YOUR_GRAVITY_EXPLORER_API_KEY"
  //   },
  //   customChains: [
  //     {
  //       network: "gravity",
  //       chainId: 1625,
  //       urls: {
  //         apiURL: "https://explorer.gravity.xyz/api",
  //         browserURL: "https://explorer.gravity.xyz/"
  //       }
  //     }
  //   ]
  // }
};

export default config;
