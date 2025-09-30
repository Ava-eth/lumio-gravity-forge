import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("========================================");
  console.log("NFT Collection Factory Deployment");
  console.log("========================================\n");

  console.log("Deploying with account:", deployer.address);
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", ethers.formatEther(balance), "G");
  
  if (balance < ethers.parseEther("100")) {
    console.warn("\n⚠️  WARNING: Low balance. Recommended at least 100 G for deployment + gas\n");
  }

  console.log("\nDeploying NFTCollectionFactory...");
  
  // Deploy the NFTCollectionFactory
  const NFTCollectionFactory = await ethers.getContractFactory("NFTCollectionFactory");
  const factory = await NFTCollectionFactory.deploy();

  console.log("Waiting for deployment transaction...");
  await factory.waitForDeployment();
  
  const factoryAddress = await factory.getAddress();

  console.log("\n========================================");
  console.log("✅ DEPLOYMENT SUCCESSFUL!");
  console.log("========================================\n");
  
  console.log("Contract Address:", factoryAddress);
  console.log("Transaction Hash:", factory.deploymentTransaction()?.hash);
  console.log("Deployer:", deployer.address);
  
  // Get contract configuration
  const treasury = await factory.TREASURY();
  const deploymentFee = await factory.deploymentFee();
  const collectionFee = await factory.collectionFee();
  const platformMintFee = await factory.platformMintFee();
  const owner = await factory.owner();
  
  console.log("\n========================================");
  console.log("Contract Configuration");
  console.log("========================================\n");
  console.log("Treasury Address:", treasury);
  console.log("Contract Owner:", owner);
  console.log("Deployment Fee:", ethers.formatEther(deploymentFee), "G");
  console.log("Collection Fee:", ethers.formatEther(collectionFee), "G");
  console.log("Total Deployment Cost:", ethers.formatEther(deploymentFee + collectionFee), "G");
  console.log("Platform Mint Fee:", ethers.formatEther(platformMintFee), "G per NFT");

  console.log("\n========================================");
  console.log("Next Steps");
  console.log("========================================\n");
  
  console.log("1. Update Frontend Configuration:");
  console.log("   File: src/config/contracts.ts");
  console.log(`   address: "${factoryAddress}",\n`);
  
  console.log("2. Verify Contract (Optional):");
  console.log(`   npx hardhat verify --network gravity ${factoryAddress}\n`);
  
  console.log("3. Test Deployment:");
  console.log("   - Go to your app");
  console.log("   - Connect wallet");
  console.log("   - Try creating a collection");
  console.log("   - Ensure you have at least 1510 G (1500 + gas)\n");

  console.log("4. Explore on Gravity:");
  console.log(`   https://explorer.gravity.xyz/address/${factoryAddress}\n`);

  // Save deployment info to file
  const deploymentInfo = {
    network: "gravity",
    factoryAddress: factoryAddress,
    treasury: treasury,
    deploymentFee: ethers.formatEther(deploymentFee),
    collectionFee: ethers.formatEther(collectionFee),
    platformMintFee: ethers.formatEther(platformMintFee),
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    txHash: factory.deploymentTransaction()?.hash
  };

  const fs = require('fs');
  const path = require('path');
  const deploymentsDir = path.join(__dirname, '../deployments');
  
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir);
  }
  
  fs.writeFileSync(
    path.join(deploymentsDir, 'factory-latest.json'),
    JSON.stringify(deploymentInfo, null, 2)
  );
  
  console.log("✅ Deployment info saved to: deployments/factory-latest.json\n");
  
  console.log("========================================\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ DEPLOYMENT FAILED\n");
    console.error(error);
    process.exit(1);
  });
