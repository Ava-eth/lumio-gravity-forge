import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { ethers } from "https://esm.sh/ethers@6.15.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const signerPrivateKey = Deno.env.get("LP_MIGRATION_SIGNER_PRIVATE_KEY");

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // GET: Check eligibility
    if (action === "check") {
      const wallet = url.searchParams.get("wallet")?.toLowerCase();
      if (!wallet) {
        return jsonResponse({ error: "wallet param required" }, 400);
      }

      // Get migration config
      const { data: config } = await supabase
        .from("lp_migration_config")
        .select("*")
        .limit(1)
        .single();

      if (!config || !config.is_enabled) {
        return jsonResponse({ eligible: false, reason: "Migration not active" });
      }

      // Check presale participation gate
      if (config.presale_project_id) {
        const { data: contribution } = await supabase
          .from("launchpad_contributions")
          .select("id")
          .eq("project_id", config.presale_project_id)
          .eq("contributor_wallet", wallet)
          .limit(1)
          .single();

        if (!contribution) {
          return jsonResponse({
            eligible: false,
            reason: "Must have participated in the selected presale",
          });
        }
      }

      // Get LP balance
      const { data: lpData } = await supabase
        .from("lp_balances")
        .select("balance")
        .eq("user_wallet", wallet)
        .single();

      const lpBalance = lpData?.balance || 0;

      // Get already claimed
      const { data: claims } = await supabase
        .from("lp_migration_claims")
        .select("lp_spent")
        .eq("wallet_address", wallet);

      const totalClaimed = (claims || []).reduce(
        (sum: number, c: any) => sum + Number(c.lp_spent),
        0
      );

      const availableLP = Math.max(0, lpBalance - totalClaimed);

      return jsonResponse({
        eligible: true,
        lp_balance: lpBalance,
        lp_already_claimed: totalClaimed,
        lp_available: availableLP,
        exchange_rate: config.exchange_rate,
        token_symbol: config.token_symbol,
        max_claim_per_wallet: config.max_claim_per_wallet,
        gravity_contract: config.gravity_contract_address,
        monad_contract: config.monad_contract_address,
      });
    }

    // POST: Sign a claim message
    if (action === "sign" && req.method === "POST") {
      if (!signerPrivateKey) {
        return jsonResponse(
          { error: "Oracle signer not configured" },
          500
        );
      }

      const body = await req.json();
      const wallet = body.wallet?.toLowerCase();
      const lpAmount = Number(body.lp_amount);
      const chain = body.chain; // 'gravity' or 'monad'

      if (!wallet || !lpAmount || !chain) {
        return jsonResponse(
          { error: "wallet, lp_amount, chain required" },
          400
        );
      }

      if (!["gravity", "monad"].includes(chain)) {
        return jsonResponse({ error: "Invalid chain" }, 400);
      }

      // Get config
      const { data: config } = await supabase
        .from("lp_migration_config")
        .select("*")
        .limit(1)
        .single();

      if (!config || !config.is_enabled) {
        return jsonResponse({ error: "Migration not active" }, 403);
      }

      const contractAddress =
        chain === "gravity"
          ? config.gravity_contract_address
          : config.monad_contract_address;

      if (!contractAddress) {
        return jsonResponse(
          { error: `No contract configured for ${chain}` },
          400
        );
      }

      // Check presale participation
      if (config.presale_project_id) {
        const { data: contribution } = await supabase
          .from("launchpad_contributions")
          .select("id")
          .eq("project_id", config.presale_project_id)
          .eq("contributor_wallet", wallet)
          .limit(1)
          .single();

        if (!contribution) {
          return jsonResponse(
            { error: "Not eligible - no presale participation" },
            403
          );
        }
      }

      // Check LP balance
      const { data: lpData } = await supabase
        .from("lp_balances")
        .select("balance, total_spent")
        .eq("user_wallet", wallet)
        .single();

      const lpBalance = lpData?.balance || 0;

      const { data: claims } = await supabase
        .from("lp_migration_claims")
        .select("lp_spent")
        .eq("wallet_address", wallet);

      const totalClaimed = (claims || []).reduce(
        (sum: number, c: any) => sum + Number(c.lp_spent),
        0
      );

      const availableLP = Math.max(0, lpBalance - totalClaimed);

      if (lpAmount > availableLP) {
        return jsonResponse(
          {
            error: `Insufficient LP. Available: ${availableLP}, requested: ${lpAmount}`,
          },
          400
        );
      }

      // Generate unique nonce
      const nonce = Date.now();

      // Determine chain ID
      const chainId = chain === "gravity" ? 1625 : 143;

      // Convert LP amount to wei-scale (LP is integer, contract expects wei)
      const lpAmountWei = ethers.parseUnits(lpAmount.toString(), 18);

      // Sign the message: (user, lpAmount, nonce, chainId, contractAddress)
      const signer = new ethers.Wallet(signerPrivateKey);
      const messageHash = ethers.solidityPackedKeccak256(
        ["address", "uint256", "uint256", "uint256", "address"],
        [wallet, lpAmountWei, nonce, chainId, contractAddress]
      );
      const signature = await signer.signMessage(ethers.getBytes(messageHash));

      // Record the claim in DB (pending tx)
      const tokensReceived =
        lpAmount * Number(config.exchange_rate);

      await supabase.from("lp_migration_claims").insert({
        wallet_address: wallet,
        lp_spent: lpAmount,
        tokens_received: tokensReceived,
        chain,
        nonce,
      });

      // Deduct and burn LP from user's balance
      const newBalance = availableLP - lpAmount;
      const { error: lpUpdateError } = await supabase
        .from("lp_balances")
        .update({
          balance: Math.max(0, lpBalance - lpAmount),
          total_spent: (lpData?.total_spent || 0) + lpAmount,
        })
        .eq("user_wallet", wallet);

      if (lpUpdateError) {
        console.error("Failed to deduct LP:", lpUpdateError);
      }

      // Record the burn as an LP transaction
      await supabase.from("lp_transactions").insert({
        user_wallet: wallet,
        lp_amount: -lpAmount,
        transaction_type: "migration_burn",
        collection_address: contractAddress,
        status: "completed",
      });

      return jsonResponse({
        signature,
        nonce,
        lp_amount_wei: lpAmountWei.toString(),
        chain_id: chainId,
        contract_address: contractAddress,
        tokens_expected: tokensReceived,
      });
    }

    // POST: Record tx hash after successful claim
    if (action === "confirm" && req.method === "POST") {
      const body = await req.json();
      const wallet = body.wallet?.toLowerCase();
      const nonce = body.nonce;
      const txHash = body.tx_hash;

      if (!wallet || !nonce || !txHash) {
        return jsonResponse(
          { error: "wallet, nonce, tx_hash required" },
          400
        );
      }

      const { error } = await supabase
        .from("lp_migration_claims")
        .update({ tx_hash: txHash })
        .eq("wallet_address", wallet)
        .eq("nonce", nonce);

      if (error) {
        return jsonResponse({ error: error.message }, 500);
      }

      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: "Invalid action" }, 400);
  } catch (err: any) {
    console.error("LP Migration Oracle error:", err);
    return jsonResponse({ error: err.message || "Internal error" }, 500);
  }
});

function jsonResponse(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}
