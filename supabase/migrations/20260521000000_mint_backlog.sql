-- Persist failed or missed mint events so the mint indexer can retry them later.
CREATE TABLE IF NOT EXISTS public.mint_backlog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address TEXT NOT NULL,
  collection_name TEXT,
  minter_address TEXT NOT NULL,
  token_id BIGINT NOT NULL,
  mint_price NUMERIC,
  transaction_hash TEXT NOT NULL,
  block_number BIGINT,
  log_index INTEGER,
  status TEXT NOT NULL DEFAULT 'pending',
  error_message TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_attempt_at TIMESTAMP WITH TIME ZONE,
  next_retry_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  UNIQUE (collection_address, token_id, transaction_hash)
);

CREATE INDEX IF NOT EXISTS idx_mint_backlog_status_next_retry
ON public.mint_backlog(status, next_retry_at);

CREATE INDEX IF NOT EXISTS idx_mint_backlog_collection
ON public.mint_backlog(collection_address);

ALTER TABLE public.mint_backlog ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Mint backlog is viewable by service role"
ON public.mint_backlog
FOR SELECT
USING (auth.role() = 'service_role');

CREATE POLICY "Mint backlog is manageable by service role"
ON public.mint_backlog
FOR ALL
USING (auth.role() = 'service_role');

COMMENT ON TABLE public.mint_backlog IS
'Stores mint events that failed to process or need to be replayed by the mint indexer.';