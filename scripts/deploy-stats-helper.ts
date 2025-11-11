import { ethers } from "hardhat";

async function main() {
  console.log("Deploying CollectionStatsHelper...");

  const [deployer] = await ethers.getSigners();
  console.log("Deploying with account:", deployer.address);

  // Deployed contract addresses on Gravity Chain
  const NFT_FACTORY_ADDRESS = "0xB1d1143d1b693b348c3b60936b27F4B24D68D131";
  const OPEN_MARKETPLACE_ADDRESS = "0x8Aa4264b11dDceb272DE50CE5792D3B299845184";

  // Deploy CollectionStatsHelper
  const CollectionStatsHelper = await ethers.getContractFactory("CollectionStatsHelper");
  const statsHelper = await CollectionStatsHelper.deploy(
    NFT_FACTORY_ADDRESS,
    OPEN_MARKETPLACE_ADDRESS
  );

  await statsHelper.waitForDeployment();
  const statsHelperAddress = await statsHelper.getAddress();

  console.log("✅ CollectionStatsHelper deployed to:", statsHelperAddress);
  console.log("   NFT Factory:", NFT_FACTORY_ADDRESS);
  console.log("   Open Marketplace:", OPEN_MARKETPLACE_ADDRESS);

  // Wait for a few block confirmations
  console.log("\nWaiting for block confirmations...");
  await statsHelper.deploymentTransaction()?.wait(5);

  console.log("\n📋 Deployment Summary:");
  console.log("========================");
  console.log("CollectionStatsHelper:", statsHelperAddress);
  console.log("NFT Factory:", NFT_FACTORY_ADDRESS);
  console.log("Open Marketplace:", OPEN_MARKETPLACE_ADDRESS);
  console.log("========================\n");

  console.log("🔍 To verify on block explorer:");
  console.log(`npx hardhat verify --network gravity ${statsHelperAddress} "${NFT_FACTORY_ADDRESS}" "${OPEN_MARKETPLACE_ADDRESS}"`);

  // Test a few basic calls
  console.log("\n🧪 Testing basic functionality...");
  try {
    const collections = await statsHelper.getAllCollections();
    console.log(`Found ${collections.length} collections`);
    
    if (collections.length > 0) {
      console.log("Getting stats for first collection...");
      const stats = await statsHelper.getCollectionStats(collections[0]);
      console.log("Collection:", stats.name);
      console.log("Total Supply:", stats.totalSupply.toString());
      console.log("Floor Price:", ethers.formatEther(stats.floorPrice), "G");
      console.log("Listed Count:", stats.listedCount.toString());
      console.log("Unique Holders:", stats.uniqueHolders.toString());
    }
  } catch (error) {
    console.log("Note: Could not test stats (this is normal if no collections exist yet)");
  }

  console.log("\n✅ Deployment complete!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
