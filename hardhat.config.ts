import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.19",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    gravity: {
      url: "https://rpc.gravity.xyz", // Gravity network RPC
      chainId: 1625, // Gravity chain ID
      accounts: process.env.PRIVATE_KEY !== undefined ? [process.env.PRIVATE_KEY] : [],
    },
    localhost: {
      url: "http://127.0.0.1:8545"
    },
  },
  etherscan: {
    apiKey: {
      gravity: "YOUR_GRAVITY_EXPLORER_API_KEY"
    }
  }
};

export default config;