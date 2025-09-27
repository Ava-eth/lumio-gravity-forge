-- Create user follows table
CREATE TABLE public.user_follows (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  follower_id UUID NOT NULL,
  following_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(follower_id, following_id)
);

-- Create NFT likes table (extending existing nft_likes if needed)
CREATE TABLE IF NOT EXISTS public.nft_likes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  nft_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, nft_id)
);

-- Create NFT views table
CREATE TABLE public.nft_views (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID,
  nft_id UUID NOT NULL,
  ip_address TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create collection views table
CREATE TABLE public.collection_views (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID,
  collection_id UUID NOT NULL,
  ip_address TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nft_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_views ENABLE ROW LEVEL SECURITY;

-- User follows policies
CREATE POLICY "User follows are viewable by everyone" 
ON public.user_follows 
FOR SELECT 
USING (true);

CREATE POLICY "Users can follow others" 
ON public.user_follows 
FOR INSERT 
WITH CHECK (follower_id IN (SELECT users.id FROM users WHERE users.wallet_address IS NOT NULL));

CREATE POLICY "Users can unfollow others" 
ON public.user_follows 
FOR DELETE 
USING (follower_id IN (SELECT users.id FROM users WHERE users.wallet_address IS NOT NULL));

-- NFT views policies
CREATE POLICY "NFT views are viewable by everyone" 
ON public.nft_views 
FOR SELECT 
USING (true);

CREATE POLICY "Anyone can record NFT views" 
ON public.nft_views 
FOR INSERT 
WITH CHECK (true);

-- Collection views policies
CREATE POLICY "Collection views are viewable by everyone" 
ON public.collection_views 
FOR SELECT 
USING (true);

CREATE POLICY "Anyone can record collection views" 
ON public.collection_views 
FOR INSERT 
WITH CHECK (true);

-- Create indexes for performance
CREATE INDEX idx_user_follows_follower ON public.user_follows(follower_id);
CREATE INDEX idx_user_follows_following ON public.user_follows(following_id);
CREATE INDEX idx_nft_views_nft ON public.nft_views(nft_id);
CREATE INDEX idx_nft_views_created ON public.nft_views(created_at);
CREATE INDEX idx_collection_views_collection ON public.collection_views(collection_id);
CREATE INDEX idx_collection_views_created ON public.collection_views(created_at);

-- Function to get top NFTs by various metrics
CREATE OR REPLACE FUNCTION public.get_top_nfts_by_metric(metric_type text, limit_count integer DEFAULT 20)
RETURNS TABLE(
  nft_id uuid,
  nft_name text,
  nft_description text,
  nft_image_url text,
  nft_attributes jsonb,
  creator_wallet text,
  creator_display_name text,
  creator_avatar_url text,
  metric_value bigint,
  price numeric,
  is_listed boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF metric_type = 'most_liked' THEN
    RETURN QUERY
    SELECT 
      n.id as nft_id,
      n.name as nft_name,
      n.description as nft_description,
      n.image_url as nft_image_url,
      n.attributes as nft_attributes,
      u.wallet_address as creator_wallet,
      u.display_name as creator_display_name,
      u.avatar_url as creator_avatar_url,
      COUNT(nl.id) as metric_value,
      n.price,
      n.is_listed
    FROM nfts n
    JOIN users u ON n.creator_id = u.id
    LEFT JOIN nft_likes nl ON n.id = nl.nft_id
    GROUP BY n.id, u.wallet_address, u.display_name, u.avatar_url
    ORDER BY COUNT(nl.id) DESC
    LIMIT limit_count;
    
  ELSIF metric_type = 'most_viewed' THEN
    RETURN QUERY
    SELECT 
      n.id as nft_id,
      n.name as nft_name,
      n.description as nft_description,
      n.image_url as nft_image_url,
      n.attributes as nft_attributes,
      u.wallet_address as creator_wallet,
      u.display_name as creator_display_name,
      u.avatar_url as creator_avatar_url,
      COUNT(nv.id) as metric_value,
      n.price,
      n.is_listed
    FROM nfts n
    JOIN users u ON n.creator_id = u.id
    LEFT JOIN nft_views nv ON n.id = nv.nft_id
    GROUP BY n.id, u.wallet_address, u.display_name, u.avatar_url
    ORDER BY COUNT(nv.id) DESC
    LIMIT limit_count;
    
  ELSIF metric_type = 'most_bought' THEN
    RETURN QUERY
    SELECT 
      n.id as nft_id,
      n.name as nft_name,
      n.description as nft_description,
      n.image_url as nft_image_url,
      n.attributes as nft_attributes,
      u.wallet_address as creator_wallet,
      u.display_name as creator_display_name,
      u.avatar_url as creator_avatar_url,
      COUNT(mi.id) as metric_value,
      n.price,
      n.is_listed
    FROM nfts n
    JOIN users u ON n.creator_id = u.id
    LEFT JOIN marketplace_items mi ON n.id = mi.nft_id AND mi.is_active = false AND mi.buyer_id IS NOT NULL
    GROUP BY n.id, u.wallet_address, u.display_name, u.avatar_url
    ORDER BY COUNT(mi.id) DESC
    LIMIT limit_count;
    
  ELSE
    -- Default to most recent
    RETURN QUERY
    SELECT 
      n.id as nft_id,
      n.name as nft_name,
      n.description as nft_description,
      n.image_url as nft_image_url,
      n.attributes as nft_attributes,
      u.wallet_address as creator_wallet,
      u.display_name as creator_display_name,
      u.avatar_url as creator_avatar_url,
      0::bigint as metric_value,
      n.price,
      n.is_listed
    FROM nfts n
    JOIN users u ON n.creator_id = u.id
    ORDER BY n.created_at DESC
    LIMIT limit_count;
  END IF;
END;
$$;

-- Function to get followed creators' content
CREATE OR REPLACE FUNCTION public.get_followed_creators_content(user_wallet text)
RETURNS TABLE(
  nft_id uuid,
  nft_name text,
  nft_description text,
  nft_image_url text,
  nft_attributes jsonb,
  creator_wallet text,
  creator_display_name text,
  creator_avatar_url text,
  created_at timestamp with time zone,
  price numeric,
  is_listed boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    n.id as nft_id,
    n.name as nft_name,
    n.description as nft_description,
    n.image_url as nft_image_url,
    n.attributes as nft_attributes,
    creator.wallet_address as creator_wallet,
    creator.display_name as creator_display_name,
    creator.avatar_url as creator_avatar_url,
    n.created_at,
    n.price,
    n.is_listed
  FROM nfts n
  JOIN users creator ON n.creator_id = creator.id
  JOIN user_follows uf ON creator.id = uf.following_id
  JOIN users follower ON uf.follower_id = follower.id
  WHERE follower.wallet_address = user_wallet
  ORDER BY n.created_at DESC;
END;
$$;