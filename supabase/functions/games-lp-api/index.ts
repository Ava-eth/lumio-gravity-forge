// Games LP API — purchases, wagers, settlements, balances, history
// Auth modes:
//  - External games: Authorization: Bearer <api_key>  (key recorded in game_api_keys)
//  - In-app calls:   forward Supabase user JWT (uses anon role + RLS)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-api-key',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
function err(message: string, status = 400, extra: Record<string, unknown> = {}) {
  return json({ error: message, ...extra }, status);
}

async function sha256Hex(input: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function isAddress(a: unknown): a is string {
  return typeof a === 'string' && /^0x[a-fA-F0-9]{40}$/.test(a);
}
function asInt(v: unknown): number | null {
  const n = typeof v === 'string' ? parseInt(v, 10) : (typeof v === 'number' ? Math.trunc(v) : NaN);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

// ── In-memory rate limit per API key ──
const buckets = new Map<string, { count: number; reset: number }>();
function rateLimit(key: string, limit: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now > b.reset) {
    buckets.set(key, { count: 1, reset: now + 60_000 });
    return true;
  }
  if (b.count >= limit) return false;
  b.count++;
  return true;
}

async function authenticate(req: Request) {
  const auth = req.headers.get('authorization') || req.headers.get('x-api-key') || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token) return { ok: false as const, error: 'missing api key' };

  const hash = await sha256Hex(token);
  const { data, error } = await admin
    .from('game_api_keys')
    .select('id, game_id, is_active, rate_limit_per_minute, allowed_origins')
    .eq('key_hash', hash)
    .maybeSingle();
  if (error || !data) return { ok: false as const, error: 'invalid api key' };
  if (!data.is_active) return { ok: false as const, error: 'api key disabled' };

  const origin = req.headers.get('origin') || '';
  if (data.allowed_origins?.length && origin && !data.allowed_origins.includes(origin)) {
    return { ok: false as const, error: 'origin not allowed' };
  }
  if (!rateLimit(data.id, data.rate_limit_per_minute || 120)) {
    return { ok: false as const, error: 'rate limited', status: 429 };
  }
  // Best-effort last_used_at
  admin.from('game_api_keys').update({ last_used_at: new Date().toISOString() }).eq('id', data.id).then(() => {});
  return { ok: true as const, key: data };
}

async function getBalance(wallet: string) {
  const { data } = await admin
    .from('lp_balances')
    .select('balance, total_earned, total_spent, updated_at')
    .eq('user_wallet', wallet.toLowerCase())
    .maybeSingle();
  return data ?? { balance: 0, total_earned: 0, total_spent: 0, updated_at: null };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const url = new URL(req.url);
  // Strip Supabase function prefix: /games-lp-api/<path>
  const path = url.pathname.replace(/^.*\/games-lp-api/, '') || '/';

  try {
    // ── Public health ──
    if (path === '/' || path === '/health') {
      return json({ ok: true, service: 'games-lp-api', version: '1.0.0' });
    }

    const auth = await authenticate(req);
    if (!auth.ok) return err(auth.error, (auth as any).status ?? 401);
    const { key } = auth;

    // ── GET /balance?wallet=0x... ──
    if (req.method === 'GET' && path === '/balance') {
      const wallet = url.searchParams.get('wallet') || '';
      if (!isAddress(wallet)) return err('invalid wallet');
      return json({ wallet: wallet.toLowerCase(), ...(await getBalance(wallet)) });
    }

    // ── GET /history?wallet=&limit= ──
    if (req.method === 'GET' && path === '/history') {
      const wallet = url.searchParams.get('wallet') || '';
      if (!isAddress(wallet)) return err('invalid wallet');
      const limit = Math.min(parseInt(url.searchParams.get('limit') || '50', 10) || 50, 200);
      const { data, error } = await admin
        .from('game_sessions')
        .select('id, game_id, session_type, status, wager_lp, payout_lp, multiplier, opened_at, settled_at, metadata')
        .eq('user_wallet', wallet.toLowerCase())
        .eq('game_id', key.game_id)
        .order('opened_at', { ascending: false })
        .limit(limit);
      if (error) return err(error.message, 500);
      return json({ sessions: data });
    }

    // ── GET /session/:id ──
    if (req.method === 'GET' && path.startsWith('/session/')) {
      const id = path.split('/')[2];
      const { data, error } = await admin.from('game_sessions').select('*').eq('id', id).maybeSingle();
      if (error) return err(error.message, 500);
      if (!data) return err('not found', 404);
      if (data.game_id !== key.game_id) return err('forbidden', 403);
      return json(data);
    }

    // ── GET /leaderboard?period=24h|7d|all&limit= ──
    if (req.method === 'GET' && path === '/leaderboard') {
      const period = url.searchParams.get('period') || '7d';
      const limit = Math.min(parseInt(url.searchParams.get('limit') || '25', 10) || 25, 100);
      const since = new Date();
      if (period === '24h') since.setHours(since.getHours() - 24);
      else if (period === '7d') since.setDate(since.getDate() - 7);
      else since.setFullYear(since.getFullYear() - 10);

      const { data, error } = await admin
        .from('game_sessions')
        .select('user_wallet, wager_lp, payout_lp')
        .eq('game_id', key.game_id)
        .gte('opened_at', since.toISOString())
        .limit(5000);
      if (error) return err(error.message, 500);
      const agg = new Map<string, { wallet: string; wagered: number; won: number; net: number; plays: number }>();
      for (const r of data || []) {
        const w = r.user_wallet;
        const e = agg.get(w) || { wallet: w, wagered: 0, won: 0, net: 0, plays: 0 };
        e.wagered += r.wager_lp || 0;
        e.won += r.payout_lp || 0;
        e.net = e.won - e.wagered;
        e.plays += 1;
        agg.set(w, e);
      }
      const rows = [...agg.values()].sort((a, b) => b.net - a.net).slice(0, limit);
      return json({ period, leaderboard: rows });
    }

    // ── POST /purchase  { wallet, amount, idempotency_key, metadata? } ──
    if (req.method === 'POST' && path === '/purchase') {
      const body = await req.json().catch(() => ({}));
      const wallet = body.wallet;
      const amount = asInt(body.amount);
      const idem = body.idempotency_key;
      if (!isAddress(wallet)) return err('invalid wallet');
      if (!amount || amount <= 0) return err('invalid amount');
      if (typeof idem !== 'string' || idem.length < 4) return err('idempotency_key required');

      const { data, error } = await admin.rpc('game_open_wager', {
        p_wallet: wallet,
        p_game_id: key.game_id,
        p_wager: amount,
        p_idempotency_key: idem,
        p_session_type: 'purchase',
        p_metadata: body.metadata || {},
        p_api_key_id: key.id,
      });
      if (error) return err(error.message, 400);
      return json({ session: data, balance: await getBalance(wallet) });
    }

    // ── POST /wager  { wallet, amount, idempotency_key, metadata? } ──
    if (req.method === 'POST' && path === '/wager') {
      const body = await req.json().catch(() => ({}));
      const wallet = body.wallet;
      const amount = asInt(body.amount);
      const idem = body.idempotency_key;
      if (!isAddress(wallet)) return err('invalid wallet');
      if (amount === null) return err('invalid amount');
      if (typeof idem !== 'string' || idem.length < 4) return err('idempotency_key required');

      const { data, error } = await admin.rpc('game_open_wager', {
        p_wallet: wallet,
        p_game_id: key.game_id,
        p_wager: amount,
        p_idempotency_key: idem,
        p_session_type: 'wager',
        p_metadata: body.metadata || {},
        p_api_key_id: key.id,
      });
      if (error) return err(error.message, 400);
      return json({ session: data, balance: await getBalance(wallet) });
    }

    // ── POST /settle  { session_id, outcome: 'won'|'lost', payout?, multiplier? } ──
    if (req.method === 'POST' && path === '/settle') {
      const body = await req.json().catch(() => ({}));
      const { session_id, outcome } = body;
      const payout = asInt(body.payout) ?? 0;
      if (!session_id || !['won', 'lost'].includes(outcome)) return err('invalid params');

      // Verify session belongs to this game
      const { data: sess } = await admin.from('game_sessions').select('game_id, user_wallet').eq('id', session_id).maybeSingle();
      if (!sess) return err('session not found', 404);
      if (sess.game_id !== key.game_id) return err('forbidden', 403);

      const { data, error } = await admin.rpc('game_settle_wager', {
        p_session_id: session_id,
        p_outcome: outcome,
        p_payout: payout,
        p_multiplier: body.multiplier ?? null,
      });
      if (error) return err(error.message, 400);
      return json({ session: data, balance: await getBalance(sess.user_wallet) });
    }

    // ── POST /refund  { session_id } ──
    if (req.method === 'POST' && path === '/refund') {
      const body = await req.json().catch(() => ({}));
      const { session_id } = body;
      if (!session_id) return err('session_id required');

      const { data: sess } = await admin.from('game_sessions').select('game_id, user_wallet').eq('id', session_id).maybeSingle();
      if (!sess) return err('session not found', 404);
      if (sess.game_id !== key.game_id) return err('forbidden', 403);

      const { data, error } = await admin.rpc('game_refund_wager', { p_session_id: session_id });
      if (error) return err(error.message, 400);
      return json({ session: data, balance: await getBalance(sess.user_wallet) });
    }

    return err('not found', 404);
  } catch (e) {
    console.error(e);
    return err((e as Error).message || 'server error', 500);
  }
});
