import { ethers } from "hardhat";

/**
 * Deploy LumioSwapAggregator
 *
 * Usage:
 *   PRIVATE_KEY="0x..." npx hardhat run scripts/deploy-swap-aggregator.ts --network gravity
 *   PRIVATE_KEY="0x..." npx hardhat run scripts/deploy-swap-aggregator.ts --network base
 *
 * After deploy, update src/config/swap-aggregator.ts with the new address.
 */

// ── Per-Network Configuration ────────────────────────────────────

interface NetworkConfig {
  wrappedNative: string;
  discountNFT: string; // address(0) = no discount
  dexes: {
    name: string;
    router: string;
    dexType: number; // 0 = V2, 1 = V3, 2 = DegenSwap
  }[];
  /** Routers to whitelist for swapViaRouter (e.g. Uniswap Universal Router) */
  approvedRouters?: string[];
}

const NETWORK_CONFIGS: Record<string, NetworkConfig> = {
  gravity: {
    // WG (Wrapped G) on Gravity — official wrapped native token
    // Used by V2-style routers for Token<->Token routing through WG intermediary.
    // DegenSwap routes native G directly for buy/sell, but WG needed for constructor.
    wrappedNative: "0xBB859E225ac8Fb6BE1C7e38D87b767e95Fef0EbD", // WG on Gravity (2,743 holders)
    discountNFT: ethers.constants.AddressZero, // No discount NFT initially
    dexes: [
      {
        name: "DegenSwap",
        router: "0xe5336851050FC677A839DBF0Bef1e9856Bd10a7a",
        dexType: 2, // DEGEN_SWAP
      },
    ],
  },
  base: {
    wrappedNative: "0x4200000000000000000000000000000000000006", // WETH on Base
    discountNFT: ethers.constants.AddressZero, // No discount NFT initially
    dexes: [
      {
        name: "Uniswap V3",
        router: "0x2626664c2603336E57B271c5C0b26F421741e481", // SwapRouter02 on Base
        dexType: 1, // UNISWAP_V3
      },
      {
        name: "Aerodrome V2",
        router: "0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43", // Aerodrome Router on Base
        dexType: 0, // UNISWAP_V2 compatible
      },
    ],
    approvedRouters: [
      "0x6ff5693b99212da76AD316178A184AB56D299b43", // Uniswap Universal Router v2 on Base
      "0x2626664c2603336E57B271c5C0b26F421741e481", // SwapRouter02 on Base
    ],
  },
};

async function main() {
  const [deployer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();
  const networkName = network.chainId === 1625 ? "gravity" : network.chainId === 8453 ? "base" : "unknown";

  console.log("╔══════════════════════════════════════════════════════╗");
  console.log("║        LumioSwapAggregator Deployment               ║");
  console.log("╚══════════════════════════════════════════════════════╝");
  console.log(`Network:    ${networkName} (chainId: ${network.chainId})`);
  console.log(`Deployer:   ${deployer.address}`);
  console.log(`Balance:    ${ethers.utils.formatEther(await deployer.getBalance())} ${networkName === "base" ? "ETH" : "G"}`);

  const config = NETWORK_CONFIGS[networkName];
  if (!config) {
    console.error(`No config for network "${networkName}". Supported: gravity, base`);
    process.exit(1);
  }

  console.log(`\nWrapped Native: ${config.wrappedNative}`);
  console.log(`Discount NFT:   ${config.discountNFT}`);
  console.log(`DEXes to register: ${config.dexes.length}\n`);

  // ── Deploy ─────────────────────────────────────────────────────

  console.log("Deploying LumioSwapAggregator...");

  const SwapAggregator = await ethers.getContractFactory("LumioSwapAggregator");
  const aggregator = await SwapAggregator.deploy(
    deployer.address,          // treasury = deployer initially
    config.wrappedNative,
    config.discountNFT
  );

  await aggregator.deployed();
  console.log(`\nLumioSwapAggregator deployed to: ${aggregator.address}`);

  // ── Register DEXes ─────────────────────────────────────────────

  for (const dex of config.dexes) {
    console.log(`Registering DEX: ${dex.name} (${dex.router})...`);
    const tx = await aggregator.registerDEX(dex.name, dex.router, dex.dexType);
    await tx.wait(1);
    console.log(`  Registered (dexType: ${dex.dexType})`);
  }

  // ── Approve Routers for swapViaRouter ──────────────────────────

  if (config.approvedRouters?.length) {
    console.log(`\nApproving ${config.approvedRouters.length} router(s) for API-based routing...`);
    for (const router of config.approvedRouters) {
      console.log(`  Approving router: ${router}...`);
      const tx = await aggregator.setRouterApproval(router, true);
      await tx.wait(1);
      console.log(`  Approved`);
    }
  }

  // ── Set 1% Fee (100 bps), 0.7% NFT Discount (70 bps) ─────────

  console.log("\nSetting fees to 1% standard / 0.7% NFT holder discount...");
  const feeTx = await aggregator.setFees(100, 70);
  await feeTx.wait(1);
  console.log("  Fees updated: 100 bps (1%) standard, 70 bps (0.7%) discount");

  // ── Wait for confirmations ─────────────────────────────────────

  console.log("\nWaiting for 6 block confirmations...");
  await aggregator.deployTransaction.wait(6);

  // ── Summary ────────────────────────────────────────────────────

  console.log("\n╔══════════════════════════════════════════════════════╗");
  console.log("║        Deployment Complete                           ║");
  console.log("╚══════════════════════════════════════════════════════╝");
  console.log(`Contract:   ${aggregator.address}`);
  console.log(`Treasury:   ${deployer.address}`);
  console.log(`Default Fee: 1% (100 bps)`);
  console.log(`Discount:    0.7% (70 bps) — NFT: ${config.discountNFT === ethers.constants.AddressZero ? "disabled" : config.discountNFT}`);
  console.log(`Referral:    10% of platform fee`);
  console.log(`\nRegistered DEXes:`);
  config.dexes.forEach((d, i) => console.log(`  ${i + 1}. ${d.name} → ${d.router}`));
  if (config.approvedRouters?.length) {
    console.log(`\nApproved Routers (for Uniswap API):`);
    config.approvedRouters.forEach((r, i) => console.log(`  ${i + 1}. ${r}`));
  }
  console.log(`\nNext steps:`);
  console.log(`  1. Update src/config/swap-aggregator.ts with:`);
  console.log(`     ${networkName.toUpperCase()}_ADDRESS = "${aggregator.address}"`);
  console.log(`  2. Verify on explorer (if supported)`);
  console.log(`  3. Set discount NFT: aggregator.setDiscountNFT("<nft_address>")`);
  console.log(`  4. Transfer treasury to multisig when ready`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
