-- Create users table for profiles
CREATE TABLE public.users (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet_address TEXT NOT NULL UNIQUE,
  display_name TEXT,
  bio TEXT,
  avatar_url TEXT,
  website_url TEXT,
  twitter_url TEXT,
  instagram_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Create policies for users
CREATE POLICY "Users are viewable by everyone" 
ON public.users 
FOR SELECT 
USING (true);

CREATE POLICY "Users can update their own profile" 
ON public.users 
FOR UPDATE 
USING (wallet_address = current_setting('request.jwt.claim.wallet_address', true));

CREATE POLICY "Users can insert their own profile" 
ON public.users 
FOR INSERT 
WITH CHECK (wallet_address = current_setting('request.jwt.claim.wallet_address', true));

-- Create collections table
CREATE TABLE public.collections (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES public.users(id),
  name TEXT NOT NULL,
  description TEXT,
  category TEXT,
  banner_image TEXT,
  featured_image TEXT,
  website_url TEXT,
  discord_url TEXT,
  twitter_url TEXT,
  instagram_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;

-- Create policies for collections
CREATE POLICY "Collections are viewable by everyone" 
ON public.collections 
FOR SELECT 
USING (true);

CREATE POLICY "Users can create collections" 
ON public.collections 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Users can update their own collections" 
ON public.collections 
FOR UPDATE 
USING (creator_id IN (SELECT id FROM public.users WHERE wallet_address = current_setting('request.jwt.claim.wallet_address', true)));

-- Create NFTs table
CREATE TABLE public.nfts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES public.users(id),
  owner_id UUID NOT NULL REFERENCES public.users(id),
  collection_id UUID REFERENCES public.collections(id),
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT NOT NULL,
  price DECIMAL(18,8),
  currency TEXT DEFAULT 'ETH',
  attributes JSONB DEFAULT '[]',
  is_listed BOOLEAN DEFAULT false,
  category TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.nfts ENABLE ROW LEVEL SECURITY;

-- Create policies for NFTs
CREATE POLICY "NFTs are viewable by everyone" 
ON public.nfts 
FOR SELECT 
USING (true);

CREATE POLICY "Users can create NFTs" 
ON public.nfts 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Users can update their own NFTs" 
ON public.nfts 
FOR UPDATE 
USING (creator_id IN (SELECT id FROM public.users WHERE wallet_address = current_setting('request.jwt.claim.wallet_address', true)) 
       OR owner_id IN (SELECT id FROM public.users WHERE wallet_address = current_setting('request.jwt.claim.wallet_address', true)));

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_users_updated_at
BEFORE UPDATE ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_collections_updated_at
BEFORE UPDATE ON public.collections
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_nfts_updated_at
BEFORE UPDATE ON public.nfts
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create storage buckets for images
INSERT INTO storage.buckets (id, name, public) VALUES ('nft-images', 'nft-images', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('collection-images', 'collection-images', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true);

-- Create storage policies
CREATE POLICY "NFT images are publicly accessible" 
ON storage.objects 
FOR SELECT 
USING (bucket_id = 'nft-images');

CREATE POLICY "Users can upload NFT images" 
ON storage.objects 
FOR INSERT 
WITH CHECK (bucket_id = 'nft-images');

CREATE POLICY "Collection images are publicly accessible" 
ON storage.objects 
FOR SELECT 
USING (bucket_id = 'collection-images');

CREATE POLICY "Users can upload collection images" 
ON storage.objects 
FOR INSERT 
WITH CHECK (bucket_id = 'collection-images');

CREATE POLICY "Avatar images are publicly accessible" 
ON storage.objects 
FOR SELECT 
USING (bucket_id = 'avatars');

CREATE POLICY "Users can upload avatar images" 
ON storage.objects 
FOR INSERT 
WITH CHECK (bucket_id = 'avatars');