Chain Indexer
================

What this does
--------------
Scans Gravity chain blocks for contract creation transactions, attempts to detect whether a created contract implements ERC721 or ERC1155 (via ERC165 supportsInterface), and upserts discovered contracts into the Supabase `public_contracts` table.

Quick start
-----------
1. Ensure your environment can run TypeScript Node scripts (ts-node) or compile to JS.
2. From the repo root, run (using node + ts-node or compile):

```bash
# with ts-node
pnpm dlx ts-node scripts/chain-indexer/index.ts

# or compile and run
tsc scripts/chain-indexer/index.ts --outDir dist && node dist/scripts/chain-indexer/index.js
```

Configuration & notes
---------------------
- The script uses the project's `gravityChain` RPC URL (`https://rpc.gravity.xyz`) via `viem` createPublicClient.
- It uses the existing `supabase` client at `src/integrations/supabase/client.ts` to upsert rows. If you need elevated privileges, replace that import with a server-side client using the Supabase service role key.
- Checkpointing: the script attempts to read the highest `first_seen_block` in `public_contracts` and continues from that block + 1. The initial run will scan the last ~50k blocks by default.
- Safety: detecting standards via `supportsInterface` may fail on some contracts that don't implement ERC165; those will be recorded without a definitive type.

Deployment
----------
- For continuous indexing you can run this as a cron job, a long-running process with a small sleep between scans, or convert into an Edge Function / serverless job that scans ranges.
- If you want an event-driven approach, create a separate worker that listens to new block heads and processes new blocks as they arrive.

Next steps
----------
- Add more robust detection (try calling `name()`, `symbol()`, `totalSupply()` for more confidence).
- Add concurrency (parallel receipts) and retry/backoff for RPC rate limits.
- Store a separate `indexer_checkpoints` table in Supabase for durable state.
