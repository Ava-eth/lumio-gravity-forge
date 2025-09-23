import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying contracts with the account:", deployer.address);
  console.log("Account balance:", (await deployer.getBalance()).toString());

  // Treasury address (could be a multi-sig wallet in production)
  const treasuryAddress = deployer.address; // Using deployer as treasury for demo

  const AdvancedNFTMarketplace = await ethers.getContractFactory("AdvancedNFTMarketplace");
  const marketplace = await AdvancedNFTMarketplace.deploy(treasuryAddress);

  await marketplace.deployed();

  console.log("AdvancedNFTMarketplace deployed to:", marketplace.address);
  console.log("Treasury address:", treasuryAddress);

  // Verify contract on Gravity explorer
  console.log("\nWaiting for block confirmations...");
  await marketplace.deployTransaction.wait(6);

  console.log("\nContract deployed successfully!");
  console.log("Contract address:", marketplace.address);
  console.log("Update your frontend with this contract address in src/config/wagmi.ts");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});