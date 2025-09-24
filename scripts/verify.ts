import { run } from "hardhat";

// Contract addresses from deployment
const CONTRACTS = {
  LumioNFT: "", // Fill in after deployment
  LumioMarketplace: "", // Fill in after deployment
  LumioGovernance: "", // Fill in after deployment
  SampleCollection: "", // Fill in after deployment
};

// Constructor arguments for verification
const CONSTRUCTOR_ARGS = {
  LumioNFT: [],
  LumioMarketplace: ["0x..."], // Fee recipient address
  LumioGovernance: [],
  SampleCollection: [
    "Lumio Genesis Collection",
    "LGC", 
    "The first official collection on Lumio platform",
    "https://example.com/banner.jpg",
    "https://lumio.dev",
    10000,
    "0x...", // Royalty recipient
    500 // 5% royalty
  ]
};

async function verifyContract(contractName: string, address: string, constructorArgs: any[]) {
  console.log(`\n🔍 Verifying ${contractName}...`);
  
  try {
    await run("verify:verify", {
      address: address,
      constructorArguments: constructorArgs,
      contract: getContractPath(contractName)
    });
    console.log(`✅ ${contractName} verified successfully`);
  } catch (error: any) {
    if (error.message.toLowerCase().includes("already verified")) {
      console.log(`✅ ${contractName} is already verified`);
    } else {
      console.error(`❌ Error verifying ${contractName}:`, error.message);
    }
  }
}

function getContractPath(contractName: string): string {
  const paths: { [key: string]: string } = {
    LumioNFT: "contracts/tokens/LumioNFT.sol:LumioNFT",
    LumioMarketplace: "contracts/marketplace/LumioMarketplace.sol:LumioMarketplace", 
    LumioGovernance: "contracts/governance/LumioGovernance.sol:LumioGovernance",
    SampleCollection: "contracts/collections/LumioCollection.sol:LumioCollection"
  };
  return paths[contractName] || contractName;
}

async function main() {
  console.log("🚀 Starting contract verification...");
  
  // Verify each contract
  for (const [contractName, address] of Object.entries(CONTRACTS)) {
    if (address && address !== "") {
      await verifyContract(
        contractName, 
        address, 
        CONSTRUCTOR_ARGS[contractName as keyof typeof CONSTRUCTOR_ARGS]
      );
    } else {
      console.log(`⚠️ Skipping ${contractName} - no address provided`);
    }
  }
  
  console.log("\n🎉 Verification process completed!");
  console.log("\n📋 Verification Summary:");
  console.log("=========================");
  for (const [contractName, address] of Object.entries(CONTRACTS)) {
    if (address && address !== "") {
      console.log(`${contractName}: ${address}`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});