import { HardhatUserConfig } from "hardhat/config";
// Note: Using Hardhat v3, toolbox not yet compatible

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.21",
    settings: {
      optimizer: {
        enabled: true,
        runs: 50,
      },
      viaIR: true,
    },
  },
  networks: {
    gravity: {
      type: "http" as const,
      url: "https://rpc.gravity.xyz",
      chainId: 1625,
      accounts: process.env.PRIVATE_KEY !== undefined ? [process.env.PRIVATE_KEY] : [],
    },
    base: {
      type: "http" as const,
      url: "https://mainnet.base.org",
      chainId: 8453,
      accounts: process.env.PRIVATE_KEY !== undefined ? [process.env.PRIVATE_KEY] : [],
    },
    monad: {
      type: "http" as const,
      url: "https://rpc.monad.xyz/monad",
      chainId: 143,
      accounts: process.env.PRIVATE_KEY !== undefined ? [process.env.PRIVATE_KEY] : [],
    },
    localhost: {
      type: "edr-simulated" as const,
    },
  },
};

export default config;
