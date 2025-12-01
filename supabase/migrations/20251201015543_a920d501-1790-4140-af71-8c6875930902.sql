-- Create spotlight_items table for proper spotlight/advertisement management
CREATE TABLE IF NOT EXISTS spotlight_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('collection', 'advertisement')),
  
  -- For collections: reference to actual contract
  collection_id UUID REFERENCES user_contracts(id) ON DELETE CASCADE,
  
  -- For advertisements: custom data
  title TEXT,
  description TEXT,
  image_url TEXT,
  button_text TEXT,
  target_url TEXT,
  
  -- Common fields
  priority INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  -- Ensure either collection_id OR advertisement data is present
  CONSTRAINT valid_spotlight_item CHECK (
    (type = 'collection' AND collection_id IS NOT NULL) OR
    (type = 'advertisement' AND title IS NOT NULL AND image_url IS NOT NULL)
  )
);

-- Create index for faster queries
CREATE INDEX idx_spotlight_items_priority ON spotlight_items(priority DESC, created_at DESC) WHERE is_active = true;
CREATE INDEX idx_spotlight_items_collection ON spotlight_items(collection_id) WHERE collection_id IS NOT NULL;

-- Enable RLS
ALTER TABLE spotlight_items ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Spotlight items are viewable by everyone"
  ON spotlight_items FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can manage spotlight items"
  ON spotlight_items FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address IS NOT NULL
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

-- Migrate existing spotlight data from user_contracts
INSERT INTO spotlight_items (type, collection_id, priority, is_active, created_at)
SELECT 
  'collection' as type,
  id as collection_id,
  COALESCE(spotlight_priority, 0) as priority,
  true as is_active,
  NOW() as created_at
FROM user_contracts
WHERE is_spotlight = true
  AND is_public = true
  AND contract_address NOT LIKE '0xAD%'; -- Exclude fake advertisement entries

-- Add trigger for updated_at
CREATE TRIGGER update_spotlight_items_updated_at
  BEFORE UPDATE ON spotlight_items
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();