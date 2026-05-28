import { useCallback, useEffect, useRef, useState } from "react";

const FUNCTION_URL = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/ad-survey-lp`;
const ANON = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

export interface AdSurveyConfig {
  lp_amount: number;
  dwell_seconds: number;
  cooldown_hours: number;
  session_ttl_minutes: number;
  enabled: boolean;
}

export interface AdSurveyStatus {
  config: AdSurveyConfig;
  can_claim: boolean;
  next_claim_at: string | null;
  last_claim_at: string | null;
}

async function call(method: "GET" | "POST", body?: unknown, qs?: string) {
  const url = qs ? `${FUNCTION_URL}?${qs}` : FUNCTION_URL;
  const r = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      apikey: ANON,
      Authorization: `Bearer ${ANON}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error ?? `HTTP ${r.status}`);
  return j;
}

export function useAdSurveyClaim(wallet: string | null | undefined) {
  const [status, setStatus] = useState<AdSurveyStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const pollRef = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    try {
      const j = await call(
        "GET",
        undefined,
        wallet ? `wallet=${wallet.toLowerCase()}` : "",
      );
      setStatus(j as AdSurveyStatus);
    } catch (e) {
      console.error("ad-survey status failed", e);
    }
  }, [wallet]);

  useEffect(() => {
    refresh();
    if (pollRef.current) window.clearInterval(pollRef.current);
    pollRef.current = window.setInterval(refresh, 30_000);
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, [refresh]);

  const start = useCallback(async () => {
    if (!wallet) throw new Error("Connect wallet");
    setLoading(true);
    try {
      return await call("POST", { action: "start", wallet });
    } finally {
      setLoading(false);
    }
  }, [wallet]);

  const markClicked = useCallback(
    async (session_id: string) => {
      if (!wallet) return;
      try {
        await call("POST", { action: "mark-clicked", session_id, wallet });
      } catch (e) {
        console.warn("mark-clicked failed", e);
      }
    },
    [wallet],
  );

  const claim = useCallback(
    async (session_id: string) => {
      if (!wallet) throw new Error("Connect wallet");
      setLoading(true);
      try {
        const res = await call("POST", { action: "claim", session_id, wallet });
        await refresh();
        return res as {
          success: boolean;
          lp_awarded: number;
          next_claim_at: string;
        };
      } finally {
        setLoading(false);
      }
    },
    [wallet, refresh],
  );

  return { status, loading, refresh, start, markClicked, claim };
}
