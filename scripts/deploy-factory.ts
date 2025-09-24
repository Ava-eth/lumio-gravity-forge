import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying Lumio NFT Factory with the account:", deployer.address);
  console.log("Account balance:", (await deployer.getBalance()).toString());

  // Treasury address - replace with your actual treasury address
  const treasuryAddress = deployer.address; // Using deployer as treasury for demo
  
  console.log("Treasury address:", treasuryAddress);

  // Deploy the factory deployer which will deploy the factory
  const FactoryDeployer = await ethers.getContractFactory("FactoryDeployer");
  const factoryDeployer = await FactoryDeployer.deploy(treasuryAddress);

  await factoryDeployer.deployed();

  console.log("FactoryDeployer deployed to:", factoryDeployer.address);

  // Get the factory address
  const factoryAddress = await factoryDeployer.getFactory();
  console.log("LumioNFTFactory deployed to:", factoryAddress);

  // Wait for block confirmations
  console.log("\nWaiting for block confirmations...");
  await factoryDeployer.deployTransaction.wait(6);

  console.log("\n=== DEPLOYMENT SUMMARY ===");
  console.log("Factory Deployer:", factoryDeployer.address);
  console.log("NFT Factory:", factoryAddress);
  console.log("Treasury:", treasuryAddress);
  console.log("Deployment Fee: 0.1 G");

  console.log("\n=== NEXT STEPS ===");
  console.log("1. Update FACTORY_CONTRACT_ADDRESS in your frontend:");
  console.log(`   const FACTORY_CONTRACT_ADDRESS = "${factoryAddress}";`);
  console.log("2. Verify contracts on Gravity explorer (optional)");
  console.log("3. Test contract deployment through the UI");

  // Get factory stats
  const factoryContract = await ethers.getContractAt("LumioNFTFactory", factoryAddress);
  const stats = await factoryContract.getFactoryStats();
  
  console.log("\n=== FACTORY STATUS ===");
  console.log("Total Contracts:", stats.totalContracts.toString());
  console.log("Deployment Fee:", ethers.utils.formatEther(stats.currentDeploymentFee), "G");
  console.log("Treasury Address:", stats.treasuryAddress);
  console.log("Is Paused:", stats.isPaused);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});