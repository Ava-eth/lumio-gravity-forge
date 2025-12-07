// Helper script to batch whitelist addresses for EXISTING deployed collections
// This doesn't add the function to the contract, but helps execute multiple calls efficiently

import { ethers } from "hardhat";

async function main() {
  // Example usage:
  const collectionAddress = "0xYourCollectionAddress";
  const addresses = [
    "0xAddress1",
    "0xAddress2",
    "0xAddress3",
    // ... add up to 50-100 addresses
  ];

  const [signer] = await ethers.getSigners();
  
  // Minimal ABI for updateWhitelist
  const abi = [
    "function updateWhitelist(address account, bool allowed) external"
  ];
  
  const collection = new ethers.Contract(collectionAddress, abi, signer);

  console.log(`📝 Whitelisting ${addresses.length} addresses...`);
  
  // Option 1: Sequential (safer, slower)
  for (let i = 0; i < addresses.length; i++) {
    console.log(`  ${i + 1}/${addresses.length}: ${addresses[i]}`);
    const tx = await collection.updateWhitelist(addresses[i], true);
    await tx.wait();
  }

  // Option 2: Batch with multicall (faster, requires multicall contract)
  // const calls = addresses.map(addr => 
  //   collection.interface.encodeFunctionData("updateWhitelist", [addr, true])
  // );
  // await multicall.aggregate(calls);

  console.log("✅ All addresses whitelisted!");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
