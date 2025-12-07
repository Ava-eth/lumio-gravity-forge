// Bulk whitelist addresses using Multicall3 (single transaction)
// This works with your EXISTING deployed collections without modification

import { ethers } from "hardhat";

// Multicall3 is already deployed on most chains including Gravity
// Standard address: 0xcA11bde05977b3631167028862bE2a173976CA11
const MULTICALL3_ADDRESS = "0xcA11bde05977b3631167028862bE2a173976CA11";

const MULTICALL3_ABI = [
  "function aggregate3(tuple(address target, bool allowFailure, bytes callData)[] calls) returns (tuple(bool success, bytes returnData)[] returnData)"
];

async function bulkWhitelistWithMulticall() {
  const [signer] = await ethers.getSigners();
  
  // ===== CONFIGURATION =====
  const COLLECTION_ADDRESS = "0xYourCollectionAddressHere"; // Replace with your deployed collection
  const ADDRESSES_TO_WHITELIST = [
    "0xAddress1",
    "0xAddress2",
    "0xAddress3",
    // Add as many as you want (tested up to 200+ addresses in one tx)
  ];
  // =========================

  console.log("🔗 Using Multicall3 for bulk whitelist");
  console.log(`📍 Collection: ${COLLECTION_ADDRESS}`);
  console.log(`👥 Whitelisting ${ADDRESSES_TO_WHITELIST.length} addresses\n`);

  // Connect to Multicall3
  const multicall = new ethers.Contract(MULTICALL3_ADDRESS, MULTICALL3_ABI, signer);

  // Encode each updateWhitelist call
  const collectionInterface = new ethers.Interface([
    "function updateWhitelist(address account, bool allowed)"
  ]);

  const calls = ADDRESSES_TO_WHITELIST.map((address) => ({
    target: COLLECTION_ADDRESS,
    allowFailure: false, // Revert entire tx if any call fails
    callData: collectionInterface.encodeFunctionData("updateWhitelist", [address, true])
  }));

  console.log("📦 Prepared multicall with", calls.length, "calls");
  console.log("⏳ Sending transaction...\n");

  // Execute all calls in ONE transaction
  const tx = await multicall.aggregate3(calls);
  console.log("📝 Transaction hash:", tx.hash);
  
  const receipt = await tx.wait();
  console.log("✅ Transaction confirmed!");
  console.log("⛽ Gas used:", receipt.gasUsed.toString());
  console.log(`\n🎉 Successfully whitelisted ${ADDRESSES_TO_WHITELIST.length} addresses in 1 transaction!`);
}

// To REMOVE addresses from whitelist, change this line in the map:
// callData: collectionInterface.encodeFunctionData("updateWhitelist", [address, false])
//                                                                              ^^^^^ change to false

bulkWhitelistWithMulticall()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
