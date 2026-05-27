import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface LPMigrationConfig {
  id: string;
  presale_project_id: string | null;
  gravity_contract_address: string | null;
  monad_contract_address: string | null;
  token_address_gravity: string | null;
  token_address_monad: string | null;
  token_symbol: string;
  token_decimals: number;
  exchange_rate: number;
  max_claim_per_wallet: number;
  migration_fee_lp: number;
  oracle_signer_address: string | null;
  is_enabled: boolean;
  holder_gate_token_address: string | null;
  holder_gate_token_symbol: string | null;
  holder_gate_token_decimals: number | null;
  holder_gate_min_balance: number | null;
  created_at: string;
  updated_at: string;
}
  updated_at: string;
}

const LP_MIGRATION_KEYS = {
  config: ["lp-migration-config"] as const,
  eligibility: (wallet: string) => ["lp-migration-eligibility", wallet] as const,
};

export function useLPMigrationConfig() {
  return useQuery({
    queryKey: LP_MIGRATION_KEYS.config,
    queryFn: async (): Promise<LPMigrationConfig | null> => {
      const { data, error } = await supabase
        .from("lp_migration_config")
        .select("*")
        .limit(1)
        .single();

      if (error && error.code !== "PGRST116") {
        console.error("Error fetching LP migration config:", error);
        throw error;
      }

      return (data as LPMigrationConfig) || null;
    },
    staleTime: 30000,
  });
}

export function useUpdateLPMigrationConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (updates: Partial<LPMigrationConfig>) => {
      // Get the singleton row ID first
      const { data: existing } = await supabase
        .from("lp_migration_config")
        .select("id")
        .limit(1)
        .single();

      if (!existing) throw new Error("No config row found");

      const { error } = await supabase
        .from("lp_migration_config")
        .update(updates as any)
        .eq("id", existing.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LP_MIGRATION_KEYS.config });
      toast.success("LP Migration config updated");
    },
    onError: (error) => {
      console.error("Error updating LP migration config:", error);
      toast.error("Failed to update config");
    },
  });
}

export interface LPMigrationEligibility {
  eligible: boolean;
  reason?: string;
  lp_balance?: number;
  lp_already_claimed?: number;
  lp_available?: number;
  exchange_rate?: number;
  token_symbol?: string;
  max_claim_per_wallet?: number;
  migration_fee_lp?: number;
  gravity_contract?: string;
  monad_contract?: string;
}

export function useLPMigrationEligibility(wallet: string | undefined) {
  return useQuery({
    queryKey: LP_MIGRATION_KEYS.eligibility(wallet || ""),
    queryFn: async (): Promise<LPMigrationEligibility> => {
      if (!wallet) return { eligible: false, reason: "Wallet not connected" };

      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const url = `https://${projectId}.supabase.co/functions/v1/lp-migration-oracle?action=check&wallet=${wallet}`;

      const response = await fetch(url);
      const data = await response.json();
      return data;
    },
    enabled: !!wallet,
    staleTime: 15000,
  });
}

async function getChallenge(wallet: string) {
  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
  const url = `https://${projectId}.supabase.co/functions/v1/lp-migration-oracle?action=challenge&wallet=${wallet}`;
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to get challenge");
  return data as { message: string; nonce: string };
}

/**
 * Requests an oracle signature for an LP migration claim.
 * Requires `signMessageAsync` (from wagmi's `useSignMessage`) so the wallet
 * can prove ownership before any LP is reserved or burned.
 */
export async function requestMigrationSignature(
  wallet: string,
  lpAmount: number,
  chain: "gravity" | "monad",
  signMessageAsync: (args: { message: string }) => Promise<string>
) {
  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;

  const challenge = await getChallenge(wallet);
  const challengeSignature = await signMessageAsync({ message: challenge.message } as any);

  // 3. Exchange challenge + signature for an oracle-signed claim
  const url = `https://${projectId}.supabase.co/functions/v1/lp-migration-oracle?action=sign`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      wallet,
      lp_amount: lpAmount,
      chain,
      challenge_nonce: challenge.nonce,
      challenge_signature: challengeSignature,
    }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Failed to get signature");
  return data;
}

export async function confirmMigrationClaim(
  wallet: string,
  nonce: number,
  txHash: string
) {
  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
  const url = `https://${projectId}.supabase.co/functions/v1/lp-migration-oracle?action=confirm`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ wallet, nonce, tx_hash: txHash }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Failed to confirm");
  return data;
}
