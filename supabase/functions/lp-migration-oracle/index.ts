import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { ethers } from "https://esm.sh/ethers@6.15.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const RPC = {
  gravity: "https://rpc.gravity.xyz",
  monad: "https://testnet-rpc.monad.xyz",
  base: "https://mainnet.base.org",
} as const;

const CHAIN_ID = { gravity: 1625, monad: 143 } as const;

// ERC20 balanceOf checked across Gravity, Monad, and Base.
// Returns the SUM of balances (human units) for the holder gate.
const ERC20_BALANCE_IFACE = new ethers.Interface([
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
]);

async function getHolderGateBalance(
  tokenAddress: string,
  wallet: string,
  decimals: number,
): Promise<number> {
  const chains: Array<keyof typeof RPC> = ["gravity", "monad", "base"];
  let total = 0n;
  await Promise.all(
    chains.map(async (c) => {
      try {
        const provider = new ethers.JsonRpcProvider(RPC[c]);
        const contract = new ethers.Contract(tokenAddress, ERC20_BALANCE_IFACE, provider);
        const bal: bigint = await contract.balanceOf(wallet);
        total += bal;
      } catch {
        // chain unreachable / token not deployed on this chain — treat as 0
      }
    }),
  );
  // Convert wei → human units using configured decimals
  const divisor = 10n ** BigInt(Math.max(0, decimals));
  // safe to Number: balances we gate on are small relative to JS precision
  return Number(total) / Number(divisor);
}

async function checkHolderGate(config: any, wallet: string): Promise<{ ok: boolean; reason?: string; balance?: number; required?: number }> {
  const tokenAddr: string | null = config.holder_gate_token_address || null;
  const minBalance = Number(config.holder_gate_min_balance || 0);
  if (!tokenAddr || minBalance <= 0) return { ok: true };
  if (!ethers.isAddress(tokenAddr)) return { ok: true };
  const decimals = Number(config.holder_gate_token_decimals ?? 18);
  const balance = await getHolderGateBalance(tokenAddr, wallet, decimals);
  if (balance < minBalance) {
    const sym = config.holder_gate_token_symbol || "tokens";
    return {
      ok: false,
      reason: `Must hold at least ${minBalance} ${sym} (you hold ${balance.toLocaleString()})`,
      balance,
      required: minBalance,
    };
  }
  return { ok: true, balance, required: minBalance };
}

const LEGACY_LP_BALANCE_API =
  Deno.env.get("LP_BALANCE_FALLBACK_URL") ||
  "https://lumio-bot-production.up.railway.app/api/lp-purchase/balance";
const LP_PURCHASE_API_BASE =
  Deno.env.get("LP_PURCHASE_API_BASE") ||
  "https://lumio-bot-production.up.railway.app/api/lp-purchase";
const LP_BURN_API_PROXY =
  Deno.env.get("LP_BURN_API_PROXY") ||
  "https://lumio-bot-production.up.railway.app/api/internal/marketplace/burn-request";
const ADMIN_API_KEY = Deno.env.get("ADMIN_API_KEY") || "";

// Sliding-window rate limit per wallet on /sign
const RATE_LIMIT_WINDOW_SEC = 60;
const RATE_LIMIT_MAX = 5;

const RESERVATION_TTL_MIN = 30;

// Support both current and legacy Claimed event signatures.
const CLAIMED_TOPICS = new Set([
  ethers.id("Claimed(address,uint256,uint256,uint256,uint256)"),
  ethers.id("Claimed(address,uint256,uint256,uint256)"),
]);

async function getRailwayLPBalance(wallet: string): Promise<number | null> {
  try {
    const res = await fetch(`${LEGACY_LP_BALANCE_API}/${wallet.toLowerCase()}`);
    if (!res.ok) return null;

    const data = await res.json();
    const balance = Number(data?.balance);
    if (!Number.isFinite(balance) || balance < 0) return null;

    // Use rounding to avoid systematic off-by-one truncation errors
    // when Railway reports fractional values.
    return Math.round(balance);
  } catch {
    return null;
  }
}

// Minimal ABI fragments for preflight simulation
const CLAIM_IFACE = new ethers.Interface([
  "function claim(uint256 lpAmount, uint256 nonce, uint256 deadline, uint256 signedRate, bytes signature)",
  "function paused() view returns (bool)",
  "function oracleSigner() view returns (address)",
  "function exchangeRate() view returns (uint256)",
  "function getContractTokenBalance() view returns (uint256)",
  "function getNextNonce(address user) view returns (uint256)",
  "function maxDeadlineDuration() view returns (uint256)",
  "error InvalidSignature()",
  "error NonceOutOfOrder(uint256 got, uint256 expected)",
  "error ExceedsMaxClaim(uint256 requested, uint256 max, uint256 alreadyClaimed)",
  "error ExceedsTotalSupplyCap(uint256 requested, uint256 remaining)",
  "error InsufficientTokenBalance(uint256 requested, uint256 available)",
  "error AmountTooSmall()",
  "error EnforcedPause()",
  "error SignatureExpired(uint256 deadline)",
  "error DeadlineTooFar(uint256 deadline, uint256 maxAllowed)",
]);

async function preflightClaim(
  rpc: string,
  contractAddress: string,
  user: string,
  lpAmountWei: bigint,
  nonce: string,
  deadline: bigint,
  signedRate: bigint,
  tokenAmount: bigint,
  signature: string,
  expectedSigner: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const provider = new ethers.JsonRpcProvider(rpc);
  const contract = new ethers.Contract(contractAddress, CLAIM_IFACE, provider);

  // Step-by-step diagnostic reads to surface a precise reason
  try {
    const [paused, onchainSigner, exchangeRate, tokenBalance] = await Promise.all([
      contract.paused().catch(() => false),
      contract.oracleSigner().catch(() => null),
      contract.exchangeRate().catch(() => 0n),
      contract.getContractTokenBalance().catch(() => 0n),
    ]);

    if (paused) return { ok: false, reason: "Contract is paused (EnforcedPause)" };

    if (!onchainSigner || String(onchainSigner).toLowerCase() !== expectedSigner.toLowerCase()) {
      return {
        ok: false,
        reason: `Oracle signer mismatch — contract expects ${onchainSigner}, edge function signs as ${expectedSigner}. Call setOracleSigner on the contract.`,
      };
    }

    if (BigInt(exchangeRate) === 0n) {
      return { ok: false, reason: "On-chain exchangeRate is 0 — call setExchangeRate first" };
    }
    if (BigInt(exchangeRate) !== signedRate) {
      return {
        ok: false,
        reason: `signedRate mismatch — on-chain exchangeRate is ${exchangeRate}, edge function signed ${signedRate}. Update lp_migration_config.exchange_rate to match (rate × 1e18).`,
      };
    }

    if (tokenAmount === 0n) {
      return { ok: false, reason: "Computed tokenAmount is 0 (lpAmount × exchangeRate too small)" };
    }
    if (BigInt(tokenBalance) < tokenAmount) {
      return {
        ok: false,
        reason: `Contract token balance too low — needs ${tokenAmount}, has ${tokenBalance}. Fund the migration contract.`,
      };
    }
  } catch (e: any) {
    console.error("[preflight] diagnostic read failed:", e?.message || e);
  }

  // Final: simulate the actual claim
  try {
    const data = CLAIM_IFACE.encodeFunctionData("claim", [lpAmountWei, BigInt(nonce), deadline, signedRate, signature]);
    await provider.call({ to: contractAddress, from: user, data });
    return { ok: true };
  } catch (e: any) {
    const errData = e?.data || e?.error?.data || e?.info?.error?.data;
    if (errData && typeof errData === "string" && errData !== "0x") {
      try {
        const parsed = CLAIM_IFACE.parseError(errData);
        if (parsed) return { ok: false, reason: parsed.name };
      } catch {}
    }
    return {
      ok: false,
      reason: `${e?.shortMessage || e?.message || "Unknown revert"} — likely InvalidSignature (signer/chainId/contract mismatch)`,
    };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const signerPrivateKey = Deno.env.get("LP_MIGRATION_SIGNER_PRIVATE_KEY");

    // Best-effort: clean up expired reservations on every call
    supabase.rpc("expire_lp_migration_reservations").then(() => {}).catch(() => {});

    // ──────────────────────────────────────────────────────
    // GET /challenge?wallet=0x...
    // Returns a one-time message for the wallet to sign.
    // ──────────────────────────────────────────────────────
    if (action === "challenge") {
      const wallet = (url.searchParams.get("wallet") || "").toLowerCase();
      if (!ethers.isAddress(wallet)) return j({ error: "invalid wallet" }, 400);

      const nonce = crypto.randomUUID();
      const message =
        `Lumio LP Migration\n\n` +
        `Sign to authorize an LP-to-token claim.\n` +
        `Wallet: ${wallet}\n` +
        `Nonce: ${nonce}\n` +
        `Issued: ${new Date().toISOString()}`;

      const { error } = await supabase.from("lp_migration_challenges").insert({
        wallet_address: wallet,
        nonce,
        message,
      });
      if (error) return j({ error: error.message }, 500);
      return j({ message, nonce });
    }

    // ──────────────────────────────────────────────────────
    // GET /check?wallet=0x...
    // ──────────────────────────────────────────────────────
    if (action === "check") {
      const wallet = (url.searchParams.get("wallet") || "").toLowerCase();
      if (!ethers.isAddress(wallet)) return j({ error: "invalid wallet" }, 400);

      const { data: config } = await supabase
        .from("lp_migration_config")
        .select("*")
        .limit(1)
        .single();
      if (!config || !config.is_enabled)
        return j({ eligible: false, reason: "Migration not active" });

      if (config.presale_project_id) {
        const { data: contribution } = await supabase
          .from("launchpad_contributions")
          .select("id")
          .eq("project_id", config.presale_project_id)
          .eq("contributor_wallet", wallet)
          .limit(1)
          .maybeSingle();
        if (!contribution)
          return j({
            eligible: false,
            reason: "Must have participated in the selected presale",
          });
      }

      // Holder gate (ERC20 across Gravity/Monad/Base)
      const holderCheck = await checkHolderGate(config, wallet);
      if (!holderCheck.ok) {
        return j({ eligible: false, reason: holderCheck.reason });
      }


      const { data: lpData } = await supabase
        .from("lp_balances")
        .select("balance")
        .eq("user_wallet", wallet)
        .maybeSingle();

      // Railway is the SOURCE OF TRUTH for LP — require it. If unreachable,
      // return an explicit ineligible response so migrations are not allowed
      // based on stale local data.
      const railwayBalance = await getRailwayLPBalance(wallet);
      if (railwayBalance === null)
        return j({ eligible: false, reason: "LP balance service unavailable" }, 503);
      const lpBalance = railwayBalance;


      const { data: claims } = await supabase
        .from("lp_migration_claims")
        .select("lp_spent,status")
        .eq("wallet_address", wallet)
        .in("status", ["reserved", "confirmed"]);
      const totalConfirmed = (claims || [])
        .filter((c: any) => c.status === "confirmed")
        .reduce((s: number, c: any) => s + Number(c.lp_spent), 0);
      const totalReserved = (claims || [])
        .filter((c: any) => c.status === "reserved")
        .reduce((s: number, c: any) => s + Number(c.lp_spent), 0);
      // Railway already debits confirmed claims, so only subtract live reservations.
      const availableLP = Math.max(0, lpBalance - totalReserved);
      const totalClaimed = totalConfirmed + totalReserved;


      return j({
        eligible: true,
        lp_balance: lpBalance,
        lp_already_claimed: totalClaimed,
        lp_available: availableLP,
        exchange_rate: config.exchange_rate,
        token_symbol: config.token_symbol,
        max_claim_per_wallet: config.max_claim_per_wallet,
        migration_fee_lp: Number(config.migration_fee_lp ?? 0),
        gravity_contract: config.gravity_contract_address,
        monad_contract: config.monad_contract_address,
      });
    }

    // ──────────────────────────────────────────────────────
    // POST /sign  { wallet, lp_amount, chain, challenge_nonce, challenge_signature }
    // ──────────────────────────────────────────────────────
    if (action === "sign" && req.method === "POST") {
      if (!signerPrivateKey) return j({ error: "Oracle signer not configured" }, 500);

      const body = await req.json().catch(() => ({}));
      const wallet = (body.wallet || "").toLowerCase();
      const lpAmount = Number(body.lp_amount);
      const chain = body.chain as "gravity" | "monad";
      const challengeNonce = body.challenge_nonce as string | undefined;
      const challengeSig = body.challenge_signature as string | undefined;

      if (!ethers.isAddress(wallet)) return j({ error: "invalid wallet" }, 400);
      if (!Number.isFinite(lpAmount) || lpAmount <= 0 || !Number.isInteger(lpAmount))
        return j({ error: "lp_amount must be a positive integer" }, 400);
      if (!chain || !(chain in CHAIN_ID)) return j({ error: "invalid chain" }, 400);
      if (!challengeNonce || !challengeSig)
        return j({ error: "challenge_nonce and challenge_signature required" }, 400);

      // 1. Verify challenge — must exist, not used, not expired, match wallet
      const { data: ch } = await supabase
        .from("lp_migration_challenges")
        .select("*")
        .eq("nonce", challengeNonce)
        .maybeSingle();
      if (!ch) return j({ error: "Unknown challenge" }, 401);
      if (ch.used) return j({ error: "Challenge already used" }, 401);
      if (new Date(ch.expires_at).getTime() < Date.now())
        return j({ error: "Challenge expired" }, 401);
      if (ch.wallet_address.toLowerCase() !== wallet)
        return j({ error: "Challenge wallet mismatch" }, 401);

      let recovered: string;
      try {
        recovered = ethers.verifyMessage(ch.message, challengeSig);
      } catch {
        return j({ error: "Invalid challenge signature" }, 401);
      }
      if (recovered.toLowerCase() !== wallet)
        return j({ error: "Signature does not match wallet" }, 401);

      // 2. Rate limit
      const sinceIso = new Date(Date.now() - RATE_LIMIT_WINDOW_SEC * 1000).toISOString();
      const { count: recentCount } = await supabase
        .from("lp_migration_claims")
        .select("id", { count: "exact", head: true })
        .eq("wallet_address", wallet)
        .gte("created_at", sinceIso);
      if ((recentCount || 0) >= RATE_LIMIT_MAX)
        return j({ error: "Too many requests, slow down" }, 429);

      // 3. Config + contract lookup
      const { data: config } = await supabase
        .from("lp_migration_config")
        .select("*")
        .limit(1)
        .single();
      if (!config || !config.is_enabled) return j({ error: "Migration not active" }, 403);

      const contractAddress: string | null =
        chain === "gravity"
          ? config.gravity_contract_address
          : config.monad_contract_address;
      if (!contractAddress) return j({ error: `No contract configured for ${chain}` }, 400);

      // 4. Presale gate
      if (config.presale_project_id) {
        const { data: contribution } = await supabase
          .from("launchpad_contributions")
          .select("id")
          .eq("project_id", config.presale_project_id)
          .eq("contributor_wallet", wallet)
          .limit(1)
          .maybeSingle();
        if (!contribution)
          return j({ error: "Not eligible - no presale participation" }, 403);
      }

      // 4b. Holder gate (ERC20 across Gravity/Monad/Base)
      const holderCheckSign = await checkHolderGate(config, wallet);
      if (!holderCheckSign.ok) {
        return j({ error: holderCheckSign.reason || "Holder gate not met" }, 403);
      }


      // 5. Available LP — Railway is the AUTHORITATIVE source. Require Railway
      //    to be reachable for signing; do not fall back to local cache.
      const { data: lpData } = await supabase
        .from("lp_balances")
        .select("balance, total_spent")
        .eq("user_wallet", wallet)
        .maybeSingle();

      const railwayBalance = await getRailwayLPBalance(wallet);
      if (railwayBalance === null)
        return j({ error: "LP balance service unavailable" }, 503);
      const lpBalance = railwayBalance;

      // Mirror Railway into local cache so other widgets converge.
      if (railwayBalance !== null && Number(lpData?.balance || 0) !== railwayBalance) {
        await supabase.from("lp_balances").upsert(
          {
            user_wallet: wallet,
            balance: railwayBalance,
            total_earned: 0,
            total_spent: Number(lpData?.total_spent || 0),
            last_synced_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_wallet" },
        );
      }


      // Only subtract un-confirmed reservations — confirmed claims are already
      // reflected in Railway's balance (it debits on /confirm).
      const { data: openClaims } = await supabase
        .from("lp_migration_claims")
        .select("lp_spent,tokens_received,status")
        .eq("wallet_address", wallet)
        .in("status", ["reserved", "confirmed"]);
      const reservedOnly = (openClaims || [])
        .filter((c: any) => c.status === "reserved")
        .reduce((s: number, c: any) => s + Number(c.lp_spent), 0);
      const availableLP = Math.max(0, lpBalance - reservedOnly);
      if (lpAmount > availableLP)
        return j({ error: `Insufficient LP. Available: ${availableLP}` }, 400);


      // 6. Apply migration fee — deducted from lpAmount, rest converts to tokens
      const migrationFee = Math.max(0, Number(config.migration_fee_lp ?? 0));
      if (lpAmount <= migrationFee)
        return j({
          error: `Amount must exceed migration fee of ${migrationFee} LP`,
        }, 400);
      const effectiveLp = lpAmount - migrationFee;
      const tokensReceived = effectiveLp * Number(config.exchange_rate);

      if (config.max_claim_per_wallet && Number(config.max_claim_per_wallet) > 0) {
        const tokensClaimed = (openClaims || []).reduce(
          (s: number, c: any) => s + Number(c.tokens_received || 0),
          0,
        );
        if (tokensClaimed + tokensReceived > Number(config.max_claim_per_wallet))
          return j({ error: "Exceeds per-wallet claim cap" }, 400);
      }

      const chainId = CHAIN_ID[chain];
      // Sign for the EFFECTIVE (post-fee) amount — that's what mints on-chain.
      const lpAmountWei = ethers.parseUnits(effectiveLp.toString(), 18);

      const provider = new ethers.JsonRpcProvider(RPC[chain]);
      const migrationContract = new ethers.Contract(contractAddress, CLAIM_IFACE, provider);

      // Read live contract state — signedRate MUST equal on-chain exchangeRate
      // (audited v2 contract enforces this; the 4th claim() arg is signedRate,
      // not tokenAmount). Pull deadline window from the contract too.
      const [onchainRate, nonceBig, maxDeadline] = await Promise.all([
        migrationContract.exchangeRate(),
        migrationContract.getNextNonce(wallet),
        migrationContract.maxDeadlineDuration().catch(() => 7n * 24n * 60n * 60n),
      ]);
      const signedRate: bigint = BigInt(onchainRate);
      const tokenAmountWei = (lpAmountWei * signedRate) / 10n ** 18n;
      const nowSec = BigInt(Math.floor(Date.now() / 1000));
      // Stay safely under maxDeadlineDuration (default 7 days) — cap to 30min or window-30s.
      const windowSec = maxDeadline > 60n ? (maxDeadline - 60n) : maxDeadline;
      const deadline = nowSec + (windowSec < 30n * 60n ? windowSec : 30n * 60n);
      const nonce = nonceBig.toString();

      const signer = new ethers.Wallet(signerPrivateKey);

      // Make sure signer matches configured oracle on the target contract (defensive)
      if (
        config.oracle_signer_address &&
        signer.address.toLowerCase() !== String(config.oracle_signer_address).toLowerCase()
      ) {
        return j({ error: "Oracle signer mismatch with config" }, 500);
      }

      const messageHash = ethers.solidityPackedKeccak256(
        ["address", "uint256", "uint256", "uint256", "uint256", "uint256", "address"],
        [wallet, lpAmountWei, nonceBig, deadline, signedRate, chainId, contractAddress],
      );
      const signature = await signer.signMessage(ethers.getBytes(messageHash));

      const preflight = await preflightClaim(
        RPC[chain],
        contractAddress,
        wallet,
        lpAmountWei,
        nonce,
        deadline,
        signedRate,
        tokenAmountWei,
        signature,
        signer.address,
      );
      if (!preflight.ok) {
        return j(
          {
            error: `Claim would revert on-chain: ${preflight.reason}`,
            preflight_reason: preflight.reason,
            hint:
              "Check the LP Migration Diagnostics in the admin panel — usually a paused contract, wrong exchangeRate (must be rate × 1e18), oracleSigner mismatch, or empty contract token balance.",
          },
          400,
        );
      }



      // 8. Atomically: mark challenge used, insert reservation, deduct LP
      const { error: chErr } = await supabase
        .from("lp_migration_challenges")
        .update({ used: true })
        .eq("nonce", challengeNonce)
        .eq("used", false);
      if (chErr) return j({ error: "Challenge state error" }, 500);

      const expiresAt = new Date(Date.now() + RESERVATION_TTL_MIN * 60_000).toISOString();
      // Upsert because the on-chain getNextNonce(wallet) returns the same nonce
      // until a previous claim is confirmed — retries for the same wallet+nonce
      // must overwrite the prior reservation rather than collide on the unique
      // (wallet_address, nonce) index.
      const { error: insErr } = await supabase
        .from("lp_migration_claims")
        .upsert(
          {
            wallet_address: wallet,
            lp_spent: lpAmount,
            tokens_received: tokensReceived,
            chain,
            nonce,
            signature,
            lp_amount_wei: lpAmountWei.toString(),
            contract_address: contractAddress,
            chain_id: chainId,
            status: "reserved",
            expires_at: expiresAt,
          },
          { onConflict: "wallet_address,nonce" },
        );
      if (insErr) return j({ error: insErr.message }, 500);

      // NOTE: Do not update `lp_balances` here. We defer authoritative
      // balance updates until after Railway `/confirm` (in the `confirm`
      // action) to avoid optimistic drift. Local DB will reflect a
      // reservation via `lp_migration_claims` and `lp_transactions`.

      // Create an external LP purchase reservation in the legacy LP backend
      let externalTxId: string | null = null;
      try {
        const initResp = await fetch(`${LP_PURCHASE_API_BASE}/initiate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            wallet_address: wallet,
            amount: lpAmount,
            purchase_type: 'migration',
            item_id: `migration:${nonce}`,
            item_name: 'LP Migration',
          }),
        });
        if (initResp.ok) {
          const initData = await initResp.json();
          externalTxId = initData?.transaction_id || null;
        } else {
          console.warn('LP purchase initiate failed', await initResp.text());
        }
      } catch (e) {
        console.warn('LP purchase initiate error', e);
      }

      await supabase.from("lp_transactions").insert({
        user_wallet: wallet,
        lp_amount: -lpAmount,
        transaction_type: "migration",
        collection_address: contractAddress,
        status: "pending",
        external_reference_id: externalTxId,
      });


      return j({
        signature,
        nonce,
        deadline: deadline.toString(),
        lp_amount_wei: lpAmountWei.toString(),
        signed_rate: signedRate.toString(),
        token_amount_wei: tokenAmountWei.toString(),
        chain_id: chainId,
        contract_address: contractAddress,
        tokens_expected: tokensReceived,
        migration_fee_lp: migrationFee,
        effective_lp: effectiveLp,
        expires_at: expiresAt,
      });
    }

    // Admin debug endpoint (secure): POST /debug { wallet, nonce }
    // Returns claim, transactions, balances and burn audit rows for investigation.
    // Protected by x-admin-key header matching ADMIN_API_KEY.
    if (action === "debug" && req.method === "POST") {
      const adminKey = req.headers.get("x-admin-key") || "";
      if (!ADMIN_API_KEY || adminKey !== ADMIN_API_KEY) return j({ error: "unauthorized" }, 403);
      const body = await req.json().catch(() => ({}));
      const wallet = (body.wallet || "").toLowerCase();
      const nonce = body.nonce ? String(body.nonce) : null;
      if (!ethers.isAddress(wallet)) return j({ error: "invalid wallet" }, 400);

      try {
        const listClaims = !!body.listClaims;
        const claimQ = listClaims
          ? await supabase.from("lp_migration_claims").select("*").eq("wallet_address", wallet).order("created_at", { ascending: false }).limit(20)
          : await supabase.from("lp_migration_claims").select("*").eq("wallet_address", wallet).maybeSingle();
        const txQ = await supabase.from("lp_transactions").select("*").eq("user_wallet", wallet).order("created_at", { ascending: false }).limit(20);
        const balQ = await supabase.from("lp_balances").select("*").eq("user_wallet", wallet).maybeSingle();
        const burnsQ = await supabase.from("lp_burns").select("*").eq("wallet_address", wallet).order("created_at", { ascending: false }).limit(20);

        return j({
          claim: claimQ.data ?? null,
          claim_error: claimQ.error ? String(claimQ.error.message || claimQ.error) : null,
          transactions: txQ.data ?? [],
          transactions_error: txQ.error ? String(txQ.error.message || txQ.error) : null,
          balance: balQ.data ?? null,
          balance_error: balQ.error ? String(balQ.error.message || balQ.error) : null,
          burns: burnsQ.data ?? [],
          burns_error: burnsQ.error ? String(burnsQ.error.message || burnsQ.error) : null,
        });
      } catch (e) {
        return j({ error: String(e?.message || e) }, 500);
      }
    }

    // ──────────────────────────────────────────────────────
    // POST /confirm  { wallet, nonce, tx_hash }
    // Verifies the on-chain receipt before marking confirmed.
    // ──────────────────────────────────────────────────────
    if (action === "confirm" && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const wallet = (body.wallet || "").toLowerCase();
      const nonce = body.nonce ? String(body.nonce) : "";
      const txHash = body.tx_hash as string | undefined;

      if (!ethers.isAddress(wallet) || !nonce || !txHash || !/^0x[0-9a-fA-F]{64}$/.test(txHash))
        return j({ error: "invalid params" }, 400);

      const { data: claim } = await supabase
        .from("lp_migration_claims")
        .select("*")
        .eq("wallet_address", wallet)
        .eq("nonce", nonce)
        .maybeSingle();
      if (!claim) return j({ error: "claim not found" }, 404);
      if (claim.status === "confirmed")
        return j({ success: true, already: true });
      if (claim.status !== "reserved")
        return j({ error: `claim is ${claim.status}` }, 400);

      const chain = claim.chain as "gravity" | "monad";
      const provider = new ethers.JsonRpcProvider(RPC[chain]);
      let receipt: ethers.TransactionReceipt | null;
      try {
        receipt = await provider.getTransactionReceipt(txHash);
      } catch (e) {
        return j({ error: "RPC error fetching receipt" }, 502);
      }
      if (!receipt) return j({ error: "Transaction not found yet" }, 404);
      if (receipt.status !== 1) return j({ error: "Transaction reverted" }, 400);
      if (
        receipt.to &&
        claim.contract_address &&
        receipt.to.toLowerCase() !== String(claim.contract_address).toLowerCase()
      )
        return j({ error: "Tx target mismatch" }, 400);

      // Look for Claimed event matching wallet + nonce.
      // Current contract emits: Claimed(user, lpAmount, tokenAmount, nonce, deadline)
      // Legacy emits:          Claimed(user, lpAmount, tokenAmount, nonce)
      // Try to detect the Claimed event robustly. Some contract versions
      // index the user address, some don't; topics layout can vary. We
      // therefore look for any log from the contract with a Claimed
      // topic and attempt to decode its data. We validate by checking
      // that the decoded nonce (and lp amount when available) match the
      // claim stored locally.
      const matched = receipt.logs.some((log) => {
        if (!claim.contract_address) return false;
        if (log.address.toLowerCase() !== String(claim.contract_address).toLowerCase()) return false;
        const topic0 = (log.topics[0] || "").toLowerCase();
        if (!CLAIMED_TOPICS.has(topic0)) return false;

        // Try the 4-arg (current) event first, then legacy 3-arg.
        try {
          const decoded = ethers.AbiCoder.defaultAbiCoder().decode(["uint256", "uint256", "uint256", "uint256"], log.data);
          const decodedLp = decoded[0];
          const decodedNonce = decoded[2];
          if (decodedNonce.toString() === String(nonce)) {
            // If we have lp_amount_wei recorded on the claim, verify it matches the event.
            try {
              if (claim.lp_amount_wei && BigInt(claim.lp_amount_wei) !== BigInt(0)) {
                if (BigInt(decodedLp).toString() !== String(claim.lp_amount_wei)) return false;
              }
            } catch (_) { /* ignore verification errors and still accept nonce match */ }
            return true;
          }
          return false;
        } catch {
          try {
            const decodedLegacy = ethers.AbiCoder.defaultAbiCoder().decode(["uint256", "uint256", "uint256"], log.data);
            const decodedLp = decodedLegacy[0];
            const decodedNonce = decodedLegacy[2];
            if (decodedNonce.toString() === String(nonce)) {
              try {
                if (claim.lp_amount_wei && BigInt(claim.lp_amount_wei) !== BigInt(0)) {
                  if (BigInt(decodedLp).toString() !== String(claim.lp_amount_wei)) return false;
                }
              } catch (_) {}
              return true;
            }
            return false;
          } catch {
            return false;
          }
        }
      });
      if (!matched)
        return j({ error: "Claimed event for this nonce not found in receipt" }, 400);

      const { error } = await supabase
        .from("lp_migration_claims")
        .update({ tx_hash: txHash, status: "confirmed", confirmed_at: new Date().toISOString() })
        .eq("id", claim.id);
      if (error) return j({ error: error.message }, 500);

      await supabase.from("lp_transactions").insert({
        user_wallet: wallet,
        lp_amount: -Number(claim.lp_spent),
        transaction_type: "migration",
        collection_address: claim.contract_address,
        status: "confirmed",
        tx_hash: txHash,
      });


      // Attempt to confirm the corresponding external LP purchase (if any)
      try {
        const { data: reserveTx } = await supabase
          .from('lp_transactions')
          .select('external_reference_id')
          .eq('user_wallet', wallet)
          .eq('transaction_type', 'migration')
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        const externalId = reserveTx?.external_reference_id || null;
        if (externalId) {
          try {
            const confirmResp = await fetch(`${LP_PURCHASE_API_BASE}/confirm`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ transaction_id: externalId, onchain_tx_hash: txHash }),
            });
            if (!confirmResp.ok) {
              console.warn('LP purchase confirm failed', await confirmResp.text());
            } else {
              // Parse authoritative response from Railway and sync local cache
              let confirmData: any = null;
              try {
                confirmData = await confirmResp.json();
              } catch (e) {
                console.warn('Failed parsing confirm response JSON', e);
              }

              // If Railway returns a new_balance field, use it as the single source
              // of truth and upsert our local lp_balances to match exactly.
              if (confirmData && (confirmData.new_balance !== undefined || confirmData.balance !== undefined)) {
                const newBalance = Number(confirmData.new_balance ?? confirmData.balance);
                if (Number.isFinite(newBalance)) {
                  try {
                    await supabase
                      .from('lp_balances')
                      .upsert({ user_wallet: wallet, balance: Math.max(0, Math.round(newBalance)), updated_at: new Date().toISOString() }, { onConflict: ['user_wallet'] });
                  } catch (e) {
                    console.warn('Failed syncing lp_balances from confirm response', e);
                  }
                }
              }

              // Mark the reservation as completed locally
              await supabase
                .from('lp_transactions')
                .update({ status: 'confirmed' })
                .eq('user_wallet', wallet)
                .eq('transaction_type', 'migration')
                .eq('status', 'pending');
            }
          } catch (e) {
            console.warn('LP purchase confirm error', e);
          }
        }
      } catch (e) {
        console.warn('Failed locating reserve tx for external confirm', e);
      }

      // Burn the LP via bot API to record audit trail + permanent destruction
      if (ADMIN_API_KEY) {
        try {
          const burnResp = await fetch(`https://lumio-bot-production.up.railway.app/api/lp/burn`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-admin-key': ADMIN_API_KEY,
            },
            body: JSON.stringify({
              wallet_address: wallet,
              amount: Number(claim.lp_spent),
              reason: `migration:${claim.nonce}`,
            }),
          });
          if (!burnResp.ok) {
            console.warn('LP burn audit failed', await burnResp.text());
          } else {
            let burnData: any = null;
            try {
              burnData = await burnResp.json();
            } catch (e) {
              console.warn('Failed parsing burn response JSON', e);
            }
            // Sync new_balance from burn response if present
            if (burnData && (burnData.new_balance !== undefined || burnData.balance !== undefined)) {
              const newBalance = Number(burnData.new_balance ?? burnData.balance);
              if (Number.isFinite(newBalance)) {
                try {
                  await supabase
                    .from('lp_balances')
                    .upsert({ user_wallet: wallet, balance: Math.max(0, Math.round(newBalance)), updated_at: new Date().toISOString() }, { onConflict: ['user_wallet'] });
                } catch (e) {
                  console.warn('Failed syncing lp_balances from burn response', e);
                }
              }
            }
          }
        } catch (e) {
          console.warn('LP burn audit call error', e);
        }
      }

      return j({ success: true });
    }

    return j({ error: "Invalid action" }, 400);
  } catch (err: any) {
    console.error("LP Migration Oracle error:", err);
    return j({ error: err.message || "Internal error" }, 500);
  }
});

function j(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
