-- Create live_mint_spotlight table for featured mint promotions on Live page
CREATE TABLE IF NOT EXISTS live_mint_spotlight (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Collection reference (can be a user_contracts collection or external)
  collection_address TEXT NOT NULL,
  collection_name TEXT NOT NULL,
  
  -- Display content
  title TEXT NOT NULL,
  subtitle TEXT,
  description TEXT,
  banner_image TEXT NOT NULL,
  button_text TEXT DEFAULT 'MINT YOUR OG BADGE',
  
  -- Timing
  mint_start_date TIMESTAMP WITH TIME ZONE,
  mint_end_date TIMESTAMP WITH TIME ZONE,
  
  -- Status
  is_active BOOLEAN NOT NULL DEFAULT true,
  priority INTEGER NOT NULL DEFAULT 0,
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX idx_live_mint_spotlight_active ON live_mint_spotlight(is_active, priority DESC) WHERE is_active = true;

-- Enable RLS
ALTER TABLE live_mint_spotlight ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Live mint spotlight is viewable by everyone"
  ON live_mint_spotlight FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can manage live mint spotlight"
  ON live_mint_spotlight FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address IS NOT NULL
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

-- Add trigger for updated_at
CREATE TRIGGER update_live_mint_spotlight_updated_at
  BEFORE UPDATE ON live_mint_spotlight
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
