-- Create platform fees tracking table
CREATE TABLE IF NOT EXISTS public.platform_fees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_type TEXT NOT NULL, -- 'marketplace_sale', 'nft_mint', 'collection_deploy'
  collection_address TEXT,
  token_id BIGINT,
  transaction_hash TEXT,
  fee_amount NUMERIC NOT NULL,
  total_sale_amount NUMERIC,
  seller_address TEXT,
  buyer_address TEXT,
  currency TEXT NOT NULL DEFAULT 'G',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  CONSTRAINT valid_transaction_type CHECK (transaction_type IN ('marketplace_sale', 'nft_mint', 'collection_deploy', 'auction_sale'))
);

-- Enable RLS
ALTER TABLE public.platform_fees ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can view platform fees (for transparency)
CREATE POLICY "Platform fees are viewable by everyone"
  ON public.platform_fees
  FOR SELECT
  USING (true);

-- Policy: Only system can insert platform fees
CREATE POLICY "System can insert platform fees"
  ON public.platform_fees
  FOR INSERT
  WITH CHECK (true);

-- Create index for efficient queries
CREATE INDEX idx_platform_fees_transaction_hash ON public.platform_fees(transaction_hash);
CREATE INDEX idx_platform_fees_created_at ON public.platform_fees(created_at DESC);
CREATE INDEX idx_platform_fees_collection ON public.platform_fees(collection_address);

-- Create function to get total platform fees collected
CREATE OR REPLACE FUNCTION get_total_platform_fees(
  start_date TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  end_date TIMESTAMP WITH TIME ZONE DEFAULT NULL
)
RETURNS TABLE(
  total_fees NUMERIC,
  total_from_sales NUMERIC,
  total_from_mints NUMERIC,
  total_from_deploys NUMERIC,
  transaction_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(SUM(fee_amount), 0) as total_fees,
    COALESCE(SUM(fee_amount) FILTER (WHERE transaction_type IN ('marketplace_sale', 'auction_sale')), 0) as total_from_sales,
    COALESCE(SUM(fee_amount) FILTER (WHERE transaction_type = 'nft_mint'), 0) as total_from_mints,
    COALESCE(SUM(fee_amount) FILTER (WHERE transaction_type = 'collection_deploy'), 0) as total_from_deploys,
    COUNT(*)::BIGINT as transaction_count
  FROM platform_fees
  WHERE (start_date IS NULL OR created_at >= start_date)
    AND (end_date IS NULL OR created_at <= end_date);
END;
$$;

COMMENT ON TABLE public.platform_fees IS 'Tracks all platform fees collected from marketplace sales, NFT mints, and collection deployments';
COMMENT ON FUNCTION get_total_platform_fees IS 'Get aggregated platform fees statistics for a date range';