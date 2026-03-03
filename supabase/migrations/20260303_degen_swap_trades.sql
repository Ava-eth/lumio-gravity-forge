-- ============================================================
-- Degen Swap: Trade history & pool snapshots
-- Stores every trade executed on DegenSwapRouter for:
--   1. Historical price charts
--   2. Gainers / losers / hot token calculations
--   3. Third-party API data source
-- ============================================================

-- Trade history (indexed from TokensBought / TokensSold events)
CREATE TABLE IF NOT EXISTS degen_trades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_address TEXT NOT NULL,
  trader_address TEXT NOT NULL,
  trade_type TEXT NOT NULL CHECK (trade_type IN ('buy', 'sell')),
  amount_in DECIMAL(38, 18) NOT NULL,
  amount_out DECIMAL(38, 18) NOT NULL,
  price_g DECIMAL(38, 18) NOT NULL,        -- price in G at time of trade
  price_usd DECIMAL(20, 8),                -- price in USD (G price * token_price)
  volume_g DECIMAL(38, 18) NOT NULL,       -- trade volume in G
  volume_usd DECIMAL(20, 8),               -- trade volume in USD
  tx_hash TEXT,
  block_number BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Pool registry (synced from on-chain pools mapping)
CREATE TABLE IF NOT EXISTS degen_pools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_address TEXT NOT NULL UNIQUE,
  token_name TEXT,
  token_symbol TEXT,
  token_logo_url TEXT,
  creator_address TEXT,
  reserve_token DECIMAL(38, 18) DEFAULT 0,
  reserve_g DECIMAL(38, 18) DEFAULT 0,
  price_g DECIMAL(38, 18) DEFAULT 0,
  price_usd DECIMAL(20, 8) DEFAULT 0,
  total_volume_g DECIMAL(38, 18) DEFAULT 0,
  total_volume_usd DECIMAL(20, 8) DEFAULT 0,
  volume_24h_g DECIMAL(38, 18) DEFAULT 0,
  volume_24h_usd DECIMAL(20, 8) DEFAULT 0,
  trade_count INTEGER DEFAULT 0,
  trade_count_24h INTEGER DEFAULT 0,
  price_change_1h DECIMAL(10, 4) DEFAULT 0,
  price_change_24h DECIMAL(10, 4) DEFAULT 0,
  liquidity_usd DECIMAL(20, 8) DEFAULT 0,
  market_cap_usd DECIMAL(20, 8) DEFAULT 0,
  total_supply DECIMAL(38, 18) DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Price snapshots for charting (1 row per token per interval)
CREATE TABLE IF NOT EXISTS degen_price_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_address TEXT NOT NULL,
  price_g DECIMAL(38, 18) NOT NULL,
  price_usd DECIMAL(20, 8),
  reserve_token DECIMAL(38, 18),
  reserve_g DECIMAL(38, 18),
  volume_g DECIMAL(38, 18) DEFAULT 0,    -- volume in this interval
  interval_type TEXT NOT NULL CHECK (interval_type IN ('1m', '5m', '15m', '1h', '4h', '1d')),
  bucket_time TIMESTAMPTZ NOT NULL,       -- start of interval
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_degen_trades_token ON degen_trades (token_address, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_degen_trades_trader ON degen_trades (trader_address, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_degen_trades_created ON degen_trades (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_degen_pools_volume ON degen_pools (volume_24h_g DESC);
CREATE INDEX IF NOT EXISTS idx_degen_pools_change ON degen_pools (price_change_24h DESC);
CREATE INDEX IF NOT EXISTS idx_degen_pools_created ON degen_pools (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_degen_snapshots_token ON degen_price_snapshots (token_address, interval_type, bucket_time DESC);
CREATE INDEX IF NOT EXISTS idx_degen_snapshots_bucket ON degen_price_snapshots (interval_type, bucket_time DESC);

-- RLS: trades are public read, insert via service role only
ALTER TABLE degen_trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE degen_pools ENABLE ROW LEVEL SECURITY;
ALTER TABLE degen_price_snapshots ENABLE ROW LEVEL SECURITY;

-- Public read for all tables
CREATE POLICY "degen_trades_public_read" ON degen_trades FOR SELECT USING (true);
CREATE POLICY "degen_pools_public_read" ON degen_pools FOR SELECT USING (true);
CREATE POLICY "degen_snapshots_public_read" ON degen_price_snapshots FOR SELECT USING (true);

-- Service role can insert/update (for edge functions / indexer)
CREATE POLICY "degen_trades_service_insert" ON degen_trades FOR INSERT WITH CHECK (true);
CREATE POLICY "degen_pools_service_all" ON degen_pools FOR ALL USING (true);
CREATE POLICY "degen_snapshots_service_insert" ON degen_price_snapshots FOR INSERT WITH CHECK (true);

-- Function to compute 24h stats for a pool
CREATE OR REPLACE FUNCTION update_degen_pool_stats(p_token_address TEXT)
RETURNS void AS $$
DECLARE
  v_vol_24h DECIMAL(38, 18);
  v_trades_24h INTEGER;
  v_price_now DECIMAL(38, 18);
  v_price_1h DECIMAL(38, 18);
  v_price_24h DECIMAL(38, 18);
  v_g_price DECIMAL(20, 8);
BEGIN
  -- 24h volume & trade count
  SELECT COALESCE(SUM(volume_g), 0), COUNT(*)
  INTO v_vol_24h, v_trades_24h
  FROM degen_trades
  WHERE token_address = p_token_address
    AND created_at > NOW() - INTERVAL '24 hours';

  -- Current price (latest trade)
  SELECT price_g INTO v_price_now
  FROM degen_trades
  WHERE token_address = p_token_address
  ORDER BY created_at DESC LIMIT 1;

  -- Price 1h ago
  SELECT price_g INTO v_price_1h
  FROM degen_trades
  WHERE token_address = p_token_address
    AND created_at <= NOW() - INTERVAL '1 hour'
  ORDER BY created_at DESC LIMIT 1;

  -- Price 24h ago
  SELECT price_g INTO v_price_24h
  FROM degen_trades
  WHERE token_address = p_token_address
    AND created_at <= NOW() - INTERVAL '24 hours'
  ORDER BY created_at DESC LIMIT 1;

  -- Get G token USD price
  SELECT (value::json->>'usd_price')::DECIMAL INTO v_g_price
  FROM app_settings WHERE key = 'g_token_price';

  v_g_price := COALESCE(v_g_price, 0);

  -- Update pool record
  UPDATE degen_pools SET
    volume_24h_g = v_vol_24h,
    volume_24h_usd = v_vol_24h * v_g_price,
    trade_count_24h = v_trades_24h,
    price_change_1h = CASE
      WHEN v_price_1h IS NOT NULL AND v_price_1h > 0
      THEN ((COALESCE(v_price_now, 0) - v_price_1h) / v_price_1h * 100)
      ELSE 0
    END,
    price_change_24h = CASE
      WHEN v_price_24h IS NOT NULL AND v_price_24h > 0
      THEN ((COALESCE(v_price_now, 0) - v_price_24h) / v_price_24h * 100)
      ELSE 0
    END,
    price_usd = COALESCE(v_price_now, price_g) * v_g_price,
    liquidity_usd = reserve_g * 2 * v_g_price,
    updated_at = NOW()
  WHERE token_address = p_token_address;
END;
$$ LANGUAGE plpgsql;
