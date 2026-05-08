# Lumio Games LP API

Base URL: `https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/games-lp-api`

Auth: `Authorization: Bearer <api_key>` (one key per game, issued from admin → `game_api_keys`).
The API key's `game_id` scopes every call — sessions/history/leaderboard for *that game only*.

All amounts are integer LP. All wallets are EVM `0x…` (lowercased server-side).

## Endpoints

| Method | Path                | Body / Query                                                           | Returns |
|--------|---------------------|------------------------------------------------------------------------|---------|
| GET    | `/health`           | —                                                                       | `{ ok }` |
| GET    | `/balance`          | `?wallet=0x…`                                                           | `{ wallet, balance, total_earned, total_spent }` |
| GET    | `/history`          | `?wallet=0x…&limit=50`                                                  | `{ sessions: [...] }` |
| GET    | `/session/:id`      | —                                                                       | session row |
| GET    | `/leaderboard`      | `?period=24h\|7d\|all&limit=25`                                          | `{ leaderboard: [...] }` |
| POST   | `/purchase`         | `{ wallet, amount, idempotency_key, metadata? }`                         | `{ session, balance }` |
| POST   | `/wager`            | `{ wallet, amount, idempotency_key, metadata? }` (debits, status=open)  | `{ session, balance }` |
| POST   | `/settle`           | `{ session_id, outcome:'won'\|'lost', payout?, multiplier? }`            | `{ session, balance }` |
| POST   | `/refund`           | `{ session_id }`                                                         | `{ session, balance }` |

## Guarantees

- **Atomic balance ops** — `FOR UPDATE` row locks; no double-spend, no negative balances.
- **Idempotent wagers/purchases** — pass a unique `idempotency_key` per `(game_id, key)`. Replays return the original session.
- **Tamper-proof state** — only the edge function can mutate balances (RPC is `SECURITY DEFINER`, REVOKEd from anon/authenticated).
- **Rate limited** per API key (`game_api_keys.rate_limit_per_minute`, default 120/min).
- **Origin pinning** — set `allowed_origins` on the key to lock browser usage.

## Wager flow

```
POST /wager   { wallet, amount: 20, idempotency_key: "round-42" }
  → { session: { id, status: "open", wager_lp: 20 }, balance: { balance: 480 } }

# game runs, decides outcome
POST /settle  { session_id, outcome: "won", payout: 60, multiplier: 3 }
  → { session: { status: "won", payout_lp: 60 }, balance: { balance: 540 } }
```

If the game crashes mid-round, call `/refund` with the open `session_id` to credit the wager back.

## React (in-app) usage

```tsx
import { useGameLP } from '@/hooks/useGameLP';

const lp = useGameLP('lumio-doll');               // uses signed-in user's wallet
lp.balance                                        // current LP
await lp.purchase(50, 'shop:pack-A:1');           // simple debit
const { session } = await lp.openWager(20, `r-${roundId}`);
await lp.settle(session.id, 'won', 60, 3);
```

External games can pass `useGameLP('my-game', { apiKey: 'sk_...' })` or call the REST endpoints directly.

## Issuing an API key (admin)

```sql
-- Generate a key client-side, then store its sha256 hash:
INSERT INTO public.game_api_keys (name, game_id, key_hash, key_prefix, allowed_origins)
VALUES ('My Game prod', 'my-game', encode(digest('THE_RAW_KEY','sha256'),'hex'),
        substr('THE_RAW_KEY',1,8), ARRAY['https://my-game.app']);
```

Give the raw key to the game once — only the hash is stored.
