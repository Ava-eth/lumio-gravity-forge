-- V3 Multi-Phase Minting Tables
-- Supports custom phase names (OG, WL, Partner, Public, etc.) with per-phase allowlists

-- ============================================================
-- Table: collection_phases
-- Caches phase configuration from blockchain for fast reads
-- ============================================================
CREATE TABLE public.collection_phases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_address TEXT NOT NULL,
  phase_id INTEGER NOT NULL,                    -- On-chain phase ID (0, 1, 2, etc.)
  phase_name TEXT NOT NULL,                     -- Custom name: "OG", "Whitelist", "Partner", "Public", etc.
  price NUMERIC NOT NULL DEFAULT 0,             -- Mint price in G tokens
  max_per_wallet INTEGER NOT NULL DEFAULT 0,    -- 0 = unlimited
  max_supply INTEGER NOT NULL DEFAULT 0,        -- 0 = unlimited
  start_time TIMESTAMP WITH TIME ZONE,          -- NULL = no start restriction
  end_time TIMESTAMP WITH TIME ZONE,            -- NULL = no end restriction
  is_active BOOLEAN NOT NULL DEFAULT false,
  requires_allowlist BOOLEAN NOT NULL DEFAULT false,
  total_minted INTEGER NOT NULL DEFAULT 0,      -- Cached minted count
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(contract_address, phase_id)
);

-- Add comment
COMMENT ON TABLE public.collection_phases IS 'Stores V3 collection phase configurations (OG, WL, Partner, Public, etc.)';

-- Create indexes for performance
CREATE INDEX idx_collection_phases_contract ON collection_phases(contract_address);
CREATE INDEX idx_collection_phases_active ON collection_phases(contract_address, is_active);
CREATE INDEX idx_collection_phases_name ON collection_phases(phase_name);

-- ============================================================
-- Table: phase_allowlist
-- Stores allowlisted addresses per phase with custom phase names
-- ============================================================
CREATE TABLE public.phase_allowlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_address TEXT NOT NULL,
  phase_id INTEGER NOT NULL,                    -- On-chain phase ID
  wallet_address TEXT NOT NULL,                 -- Allowlisted wallet (lowercase)
  added_by_wallet TEXT NOT NULL,                -- Who added this (for audit)
  notes TEXT,                                   -- Optional notes (e.g., "Twitter giveaway winner")
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(contract_address, phase_id, wallet_address)
);

-- Add comment
COMMENT ON TABLE public.phase_allowlist IS 'Stores allowlisted addresses for V3 collection phases';

-- Create indexes for performance
CREATE INDEX idx_phase_allowlist_contract ON phase_allowlist(contract_address);
CREATE INDEX idx_phase_allowlist_phase ON phase_allowlist(contract_address, phase_id);
CREATE INDEX idx_phase_allowlist_wallet ON phase_allowlist(wallet_address);
CREATE INDEX idx_phase_allowlist_lookup ON phase_allowlist(contract_address, phase_id, wallet_address);

-- ============================================================
-- Enable Row Level Security
-- ============================================================
ALTER TABLE public.collection_phases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.phase_allowlist ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- RLS Policies for collection_phases
-- ============================================================

-- Anyone can view phases (public data)
CREATE POLICY "Phases are viewable by everyone"
ON public.collection_phases
FOR SELECT
USING (true);

-- Contract owners can manage phases
CREATE POLICY "Contract owners can insert phases"
ON public.collection_phases
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_contracts uc
    JOIN users u ON uc.user_id = u.id
    WHERE uc.contract_address = collection_phases.contract_address
    AND LOWER(u.wallet_address) = LOWER(current_setting('request.jwt.claim.wallet_address', true))
  )
);

CREATE POLICY "Contract owners can update phases"
ON public.collection_phases
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM user_contracts uc
    JOIN users u ON uc.user_id = u.id
    WHERE uc.contract_address = collection_phases.contract_address
    AND LOWER(u.wallet_address) = LOWER(current_setting('request.jwt.claim.wallet_address', true))
  )
);

CREATE POLICY "Contract owners can delete phases"
ON public.collection_phases
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM user_contracts uc
    JOIN users u ON uc.user_id = u.id
    WHERE uc.contract_address = collection_phases.contract_address
    AND LOWER(u.wallet_address) = LOWER(current_setting('request.jwt.claim.wallet_address', true))
  )
);

-- ============================================================
-- RLS Policies for phase_allowlist
-- ============================================================

-- Anyone can check if an address is allowlisted (for mint eligibility)
CREATE POLICY "Allowlist is viewable by everyone"
ON public.phase_allowlist
FOR SELECT
USING (true);

-- Contract owners can add to allowlist
CREATE POLICY "Contract owners can add to allowlist"
ON public.phase_allowlist
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_contracts uc
    JOIN users u ON uc.user_id = u.id
    WHERE uc.contract_address = phase_allowlist.contract_address
    AND LOWER(u.wallet_address) = LOWER(added_by_wallet)
  )
);

-- Contract owners can delete from allowlist
CREATE POLICY "Contract owners can delete from allowlist"
ON public.phase_allowlist
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM user_contracts uc
    JOIN users u ON uc.user_id = u.id
    WHERE uc.contract_address = phase_allowlist.contract_address
    AND LOWER(u.wallet_address) = LOWER(current_setting('request.jwt.claim.wallet_address', true))
  )
);

-- ============================================================
-- Helper Functions
-- ============================================================

-- Check if wallet is allowlisted for a specific phase
CREATE OR REPLACE FUNCTION public.is_phase_allowlisted(
  contract_addr TEXT,
  phase INTEGER,
  wallet_addr TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM phase_allowlist
    WHERE contract_address = LOWER(contract_addr)
    AND phase_id = phase
    AND wallet_address = LOWER(wallet_addr)
  );
END;
$$;

-- Get all phases a wallet is eligible for
CREATE OR REPLACE FUNCTION public.get_wallet_eligible_phases(
  contract_addr TEXT,
  wallet_addr TEXT
)
RETURNS TABLE (
  phase_id INTEGER,
  phase_name TEXT,
  price NUMERIC,
  is_active BOOLEAN,
  requires_allowlist BOOLEAN,
  is_allowlisted BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    cp.phase_id,
    cp.phase_name,
    cp.price,
    cp.is_active,
    cp.requires_allowlist,
    CASE 
      WHEN cp.requires_allowlist = false THEN true
      ELSE EXISTS (
        SELECT 1 FROM phase_allowlist pa
        WHERE pa.contract_address = LOWER(contract_addr)
        AND pa.phase_id = cp.phase_id
        AND pa.wallet_address = LOWER(wallet_addr)
      )
    END as is_allowlisted
  FROM collection_phases cp
  WHERE cp.contract_address = LOWER(contract_addr)
  ORDER BY cp.phase_id;
END;
$$;

-- Bulk insert addresses to a phase allowlist
CREATE OR REPLACE FUNCTION public.bulk_add_phase_allowlist(
  contract_addr TEXT,
  phase INTEGER,
  addresses TEXT[],
  added_by TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  inserted_count INTEGER;
BEGIN
  -- Verify caller owns the contract
  IF NOT EXISTS (
    SELECT 1 FROM user_contracts uc
    JOIN users u ON uc.user_id = u.id
    WHERE uc.contract_address = LOWER(contract_addr)
    AND LOWER(u.wallet_address) = LOWER(added_by)
  ) THEN
    RAISE EXCEPTION 'Not authorized to modify this contract''s allowlist';
  END IF;

  -- Insert addresses, ignoring duplicates
  INSERT INTO phase_allowlist (contract_address, phase_id, wallet_address, added_by_wallet)
  SELECT LOWER(contract_addr), phase, LOWER(addr), LOWER(added_by)
  FROM unnest(addresses) AS addr
  ON CONFLICT (contract_address, phase_id, wallet_address) DO NOTHING;

  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  RETURN inserted_count;
END;
$$;

-- Get phase allowlist count
CREATE OR REPLACE FUNCTION public.get_phase_allowlist_count(
  contract_addr TEXT,
  phase INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN (
    SELECT COUNT(*)::INTEGER 
    FROM phase_allowlist
    WHERE contract_address = LOWER(contract_addr)
    AND phase_id = phase
  );
END;
$$;

-- Updated at trigger
CREATE OR REPLACE FUNCTION update_collection_phases_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER collection_phases_updated_at
  BEFORE UPDATE ON collection_phases
  FOR EACH ROW
  EXECUTE FUNCTION update_collection_phases_updated_at();
