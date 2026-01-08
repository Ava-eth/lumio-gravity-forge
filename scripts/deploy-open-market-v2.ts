import hre from "hardhat";
import { formatEther } from "viem";

async function main() {
  console.log("🚀 Deploying TheOpenMarketV2 to Gravity Chain...\n");

  const [deployer] = await hre.network.provider.request({
    method: "eth_accounts",
  }) as string[];
  
  const balance = await hre.network.provider.request({
    method: "eth_getBalance",
    params: [deployer, "latest"],
  }) as string;
  
  console.log("Deploying with account:", deployer);
  console.log("Account balance:", formatEther(BigInt(balance)), "G\n");

  // Treasury address
  const TREASURY_ADDRESS = "0xC928E0e89F1267A5bd7bF900536884441D4b8E30";
  
  console.log("Treasury address:", TREASURY_ADDRESS);
  console.log("Initial owner:", deployer);
  console.log("");

  // Deploy TheOpenMarketV2
  console.log("📦 Deploying TheOpenMarketV2...");
  
  const artifacts = await hre.artifacts.readArtifact("TheOpenMarketV2");
  
  // Encode constructor arguments
  const abiCoder = new (await import("ethers")).AbiCoder();
  const constructorArgs = abiCoder.encode(
    ["address", "address"],
    [deployer, TREASURY_ADDRESS]
  );
  
  const deployData = artifacts.bytecode + constructorArgs.slice(2);
  
  const txHash = await hre.network.provider.request({
    method: "eth_sendTransaction",
    params: [{
      from: deployer,
      data: deployData,
      gas: "0x1000000", // 16M gas limit
    }],
  }) as string;
  
  console.log("Transaction hash:", txHash);
  console.log("Waiting for confirmation...");
  
  // Wait for receipt
  let receipt = null;
  while (!receipt) {
    await new Promise(resolve => setTimeout(resolve, 2000));
    receipt = await hre.network.provider.request({
      method: "eth_getTransactionReceipt",
      params: [txHash],
    });
  }
  
  const marketplaceAddress = (receipt as any).contractAddress;
  console.log("✅ TheOpenMarketV2 deployed to:", marketplaceAddress);
  console.log("");

  // Summary
  console.log("📋 DEPLOYMENT SUMMARY");
  console.log("=".repeat(60));
  console.log("TheOpenMarketV2:", marketplaceAddress);
  console.log("Treasury:", TREASURY_ADDRESS);
  console.log("Owner:", deployer);
  console.log("=".repeat(60));
  console.log("");

  // Next steps
  console.log("📝 NEXT STEPS:");
  console.log("1. Verify contract on Gravity Explorer:");
  console.log(`   npx hardhat verify --network gravity ${marketplaceAddress} "${deployer}" "${TREASURY_ADDRESS}"`);
  console.log("");
  console.log("2. Update src/config/contracts.ts:");
  console.log("   - Rename OPEN_MARKET_CONFIG to OPEN_MARKET_V1_CONFIG");
  console.log("   - Create OPEN_MARKET_V2_CONFIG with new address and ABI");
  console.log("   - Point OPEN_MARKET_CONFIG alias to V2");
  console.log("");
  console.log("3. Copy ABI from:");
  console.log("   artifacts/contracts/TheOpenMarketV2.sol/TheOpenMarketV2.json");
  console.log("");
  console.log("4. Apply database migration:");
  console.log("   supabase/migrations/20260108000000_add_open_market_v2.sql");
  console.log("");
  console.log("5. Update event listeners in useMarketplaceEventListener.ts");
  console.log("");
  console.log("6. Test collection offer functionality on /omp-test page");
  console.log("");
  
  console.log("✨ Deployment complete!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
