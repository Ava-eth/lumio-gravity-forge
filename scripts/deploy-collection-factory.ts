import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying NFT Collection Factory with account:", deployer.address);
  console.log("Account balance:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)), "G");

  // Deploy the NFTCollectionFactory
  const NFTCollectionFactory = await ethers.getContractFactory("NFTCollectionFactory");
  const factory = await NFTCollectionFactory.deploy();

  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();

  console.log("\n=== DEPLOYMENT SUCCESSFUL ===");
  console.log("NFTCollectionFactory deployed to:", factoryAddress);
  console.log("Treasury address:", "0x4260AD9C250cba15D0A2279BC0A0Db4Ad20E03De");
  
  // Get fees
  const deploymentFee = await factory.deploymentFee();
  const collectionFee = await factory.collectionFee();
  const platformMintFee = await factory.platformMintFee();
  
  console.log("\n=== FEES ===");
  console.log("Deployment Fee:", ethers.formatEther(deploymentFee), "G");
  console.log("Collection Fee:", ethers.formatEther(collectionFee), "G");
  console.log("Total Fee:", ethers.formatEther(deploymentFee + collectionFee), "G");
  console.log("Platform Mint Fee:", ethers.formatEther(platformMintFee), "G per NFT");

  console.log("\n=== NEXT STEPS ===");
  console.log("1. Update src/config/contracts.ts:");
  console.log(`   address: "${factoryAddress}",`);
  console.log("2. Test collection deployment through the UI");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
