/**
 * Swap & Bridge LP Rewards
 * --------------------------------
 * Awards LP to users for successful swaps and bridges.
 * Tiered by USD volume of the trade.
 *
 * Tiers:
 *   < $1            → 0 LP   (dust filter, but no per-user limits)
 *   $1   – $50      → 5 LP   (Tier 1 / Small)
 *   $50  – $500     → 25 LP  (Tier 2 / Medium)
 *   $500+           → 100 LP (Tier 3 / Large)
 *
 * Idempotency:
 *   awardLP() uses claim_id as a server-side dedupe key, so it is safe
 *   to call multiple times for the same tx hash. We additionally keep a
 *   localStorage marker so React effects don't double-fire on re-renders.
 */

import { awardLP } from "@/services/lpPurchaseApi";

export type SwapBridgeRewardKind = "swap" | "bridge" | "oft_bridge";

export interface SwapBridgeRewardOptions {
  kind: SwapBridgeRewardKind;
  walletAddress: string;
  txHash: string;
  /** USD value of the trade. Pass 0/undefined to use the flat minimum tier. */
  usdValue?: number;
  /** Optional human-readable label, e.g. "ETH → USDC on Base". */
  label?: string;
}

const STORAGE_KEY = "lp_sb_rewarded_v1";

export function getLPRewardForUsd(usd: number | undefined | null): number {
  const v = Number(usd || 0);
  if (!isFinite(v) || v < 1) return 0;
  if (v < 50) return 5;
  if (v < 500) return 25;
  return 100;
}

function alreadyRewarded(key: string): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const set = new Set<string>(JSON.parse(raw));
    return set.has(key);
  } catch {
    return false;
  }
}

function markRewarded(key: string): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr: string[] = raw ? JSON.parse(raw) : [];
    arr.push(key);
    // keep last 200 markers
    const trimmed = arr.slice(-200);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    /* ignore */
  }
}

/**
 * Award LP for a successful swap/bridge tx. Returns the LP amount awarded
 * (0 if below the dust threshold or already rewarded).
 */
export async function rewardSwapBridge(
  opts: SwapBridgeRewardOptions
): Promise<number> {
  const { kind, walletAddress, txHash, usdValue, label } = opts;
  if (!walletAddress || !txHash) return 0;

  // For OFT bridge we can't easily get USD value (custom token) → flat Tier 1.
  const lp =
    kind === "oft_bridge" && (!usdValue || usdValue <= 0)
      ? 5
      : getLPRewardForUsd(usdValue);

  if (lp <= 0) return 0;

  const claimKey = `${kind}-${txHash.toLowerCase()}`;
  if (alreadyRewarded(claimKey)) return 0;

  // Mark optimistically so a fast re-render can't double-call.
  markRewarded(claimKey);

  try {
    const reward_card_title =
      label ||
      (kind === "swap"
        ? "Swap reward"
        : kind === "bridge"
        ? "Bridge reward"
        : "OFT bridge reward");

    await awardLP({
      wallet_address: walletAddress,
      amount: lp,
      reward_type: kind, // "swap" | "bridge" | "oft_bridge"
      reward_card_id: claimKey,
      reward_card_title,
      claim_id: claimKey,
    });
    return lp;
  } catch {
    // server-side idempotency will protect us on retry; keep the marker.
    return lp;
  }
}
