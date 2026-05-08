import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAccount } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';

const FN = 'games-lp-api';

type Outcome = 'won' | 'lost';
type SessionType = 'wager' | 'purchase';

interface CallOpts {
  apiKey?: string; // omit for in-app calls signed by user JWT
  path: string;
  method?: 'GET' | 'POST';
  body?: Record<string, unknown>;
  query?: Record<string, string | number>;
}

async function call({ apiKey, path, method = 'GET', body, query }: CallOpts) {
  const url = new URL(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${FN}${path}`);
  if (query) Object.entries(query).forEach(([k, v]) => url.searchParams.set(k, String(v)));
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
  else headers['Authorization'] = `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`;
  const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'request failed');
  return data;
}

/**
 * useGameLP — client SDK for the LP games API.
 *
 *   const lp = useGameLP('lumio-doll', { apiKey: 'sk_...' }); // apiKey optional in-app
 *   await lp.purchase(50, 'buy-pack-v1');
 *   const s = await lp.openWager(20, `round-${id}`);
 *   await lp.settle(s.session.id, 'won', 60);
 */
export function useGameLP(gameId: string, opts: { apiKey?: string } = {}) {
  const { address } = useAccount();
  const qc = useQueryClient();
  const apiKey = opts.apiKey;

  const balance = useQuery({
    queryKey: ['game-lp-balance', address],
    queryFn: () => call({ apiKey, path: '/balance', query: { wallet: address! } }),
    enabled: !!address,
    staleTime: 5_000,
  });

  const history = useQuery({
    queryKey: ['game-lp-history', gameId, address],
    queryFn: () => call({ apiKey, path: '/history', query: { wallet: address!, limit: 50 } }),
    enabled: !!address,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['game-lp-balance', address] });
    qc.invalidateQueries({ queryKey: ['game-lp-history', gameId, address] });
  };

  const purchase = useCallback(async (amount: number, idempotencyKey: string, metadata?: Record<string, unknown>) => {
    if (!address) throw new Error('wallet not connected');
    const r = await call({
      apiKey, path: '/purchase', method: 'POST',
      body: { wallet: address, amount, idempotency_key: idempotencyKey, metadata },
    });
    invalidate();
    return r;
  }, [address, apiKey]);

  const openWager = useCallback(async (
    amount: number,
    idempotencyKey: string,
    sessionType: SessionType = 'wager',
    metadata?: Record<string, unknown>,
  ) => {
    if (!address) throw new Error('wallet not connected');
    const path = sessionType === 'purchase' ? '/purchase' : '/wager';
    const r = await call({
      apiKey, path, method: 'POST',
      body: { wallet: address, amount, idempotency_key: idempotencyKey, metadata },
    });
    invalidate();
    return r;
  }, [address, apiKey]);

  const settle = useCallback(async (sessionId: string, outcome: Outcome, payout = 0, multiplier?: number) => {
    const r = await call({
      apiKey, path: '/settle', method: 'POST',
      body: { session_id: sessionId, outcome, payout, multiplier },
    });
    invalidate();
    return r;
  }, [apiKey]);

  const refund = useCallback(async (sessionId: string) => {
    const r = await call({ apiKey, path: '/refund', method: 'POST', body: { session_id: sessionId } });
    invalidate();
    return r;
  }, [apiKey]);

  const leaderboard = (period: '24h' | '7d' | 'all' = '7d', limit = 25) =>
    call({ apiKey, path: '/leaderboard', query: { period, limit } });

  return {
    address,
    balance: balance.data?.balance ?? 0,
    balanceQuery: balance,
    history: history.data?.sessions ?? [],
    historyQuery: history,
    purchase,
    openWager,
    settle,
    refund,
    leaderboard,
    refresh: invalidate,
  };
}
