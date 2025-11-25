-- Create table to track indexer processing state
CREATE TABLE IF NOT EXISTS indexer_state (
  indexer_name TEXT PRIMARY KEY,
  last_processed_block TEXT NOT NULL,
  last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  metadata JSONB
);

-- Enable RLS
ALTER TABLE indexer_state ENABLE ROW LEVEL SECURITY;

-- Policy: Public read access for monitoring
CREATE POLICY "Indexer state is viewable by everyone" 
ON indexer_state 
FOR SELECT 
USING (true);

-- Policy: Only service role can update
CREATE POLICY "Only service role can update indexer state" 
ON indexer_state 
FOR ALL 
USING (auth.role() = 'service_role');

-- Insert initial state for openmarket events indexer
INSERT INTO indexer_state (indexer_name, last_processed_block, last_updated)
VALUES ('openmarket_events', '0', NOW())
ON CONFLICT (indexer_name) DO NOTHING;

-- Comment
COMMENT ON TABLE indexer_state IS 
'Tracks processing state for blockchain event indexers. Each indexer stores the last block it processed to enable incremental syncing.';
