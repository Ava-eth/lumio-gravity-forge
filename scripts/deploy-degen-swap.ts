import hre from "hardhat";
import { formatEther } from "viem";

async function main() {
  console.log("Deploying DegenSwapRouter to Gravity Chain...\n");

  const [deployer] = (await hre.network.provider.request({
    method: "eth_accounts",
  })) as string[];

  const balance = (await hre.network.provider.request({
    method: "eth_getBalance",
    params: [deployer, "latest"],
  })) as string;

  console.log("Deploying with account:", deployer);
  console.log("Account balance:", formatEther(BigInt(balance)), "G\n");

  // Treasury address (same as other contracts)
  const TREASURY_ADDRESS = "0xC928E0e89F1267A5bd7bF900536884441D4b8E30";

  console.log("Treasury address:", TREASURY_ADDRESS);
  console.log("Initial owner:", deployer);
  console.log("");

  // Deploy DegenSwapRouter
  console.log("Deploying DegenSwapRouter...");

  const artifacts = await hre.artifacts.readArtifact("DegenSwapRouter");

  // Encode constructor arguments: (address _treasury)
  const abiCoder = new (await import("ethers")).AbiCoder();
  const constructorArgs = abiCoder.encode(["address"], [TREASURY_ADDRESS]);

  const deployData = artifacts.bytecode + constructorArgs.slice(2);

  const txHash = (await hre.network.provider.request({
    method: "eth_sendTransaction",
    params: [
      {
        from: deployer,
        data: deployData,
        gas: "0x1000000", // 16M gas limit
      },
    ],
  })) as string;

  console.log("Transaction hash:", txHash);
  console.log("Waiting for confirmation...");

  // Wait for receipt
  let receipt: any = null;
  while (!receipt) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    receipt = await hre.network.provider.request({
      method: "eth_getTransactionReceipt",
      params: [txHash],
    });
  }

  const contractAddress = receipt.contractAddress;

  console.log("\n=== DEPLOYMENT COMPLETE ===");
  console.log("DegenSwapRouter deployed to:", contractAddress);
  console.log("Treasury:", TREASURY_ADDRESS);
  console.log("Swap fee: 1% (0.7% to pool, 0.3% to treasury)");
  console.log("");
  console.log("Next steps:");
  console.log(
    "1. Update src/config/degen-swap.ts with the contract address"
  );
  console.log(
    "2. Copy ABI from artifacts/contracts/DegenSwapRouter.sol/DegenSwapRouter.json"
  );
  console.log("3. Verify on explorer: https://explorer.gravity.xyz/address/" + contractAddress);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
