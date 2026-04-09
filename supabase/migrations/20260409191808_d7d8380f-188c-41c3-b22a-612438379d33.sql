-- Add chain_id to marketplace_collections
ALTER TABLE public.marketplace_collections
  ADD COLUMN IF NOT EXISTS chain_id integer NOT NULL DEFAULT 1625;

-- Add chain_id to marketplace_items
ALTER TABLE public.marketplace_items
  ADD COLUMN IF NOT EXISTS chain_id integer NOT NULL DEFAULT 1625;

-- Add chain_id to external_marketplace_items
ALTER TABLE public.external_marketplace_items
  ADD COLUMN IF NOT EXISTS chain_id integer NOT NULL DEFAULT 1625;

-- Add indexes for chain_id filtering
CREATE INDEX IF NOT EXISTS idx_marketplace_collections_chain_id ON public.marketplace_collections(chain_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_items_chain_id ON public.marketplace_items(chain_id);
CREATE INDEX IF NOT EXISTS idx_external_marketplace_items_chain_id ON public.external_marketplace_items(chain_id);