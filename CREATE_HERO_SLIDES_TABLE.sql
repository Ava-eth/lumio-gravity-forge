-- ============================================================
-- CREATE HERO SLIDES TABLE
-- Flexible hero carousel system supporting collections, events, and adverts
-- ============================================================

CREATE TABLE IF NOT EXISTS public.hero_slides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Slide type: 'collection', 'event', 'advert'
  slide_type text NOT NULL CHECK (slide_type IN ('collection', 'event', 'advert')),
  
  -- Display order (lower number = shown first)
  priority integer NOT NULL DEFAULT 0,
  
  -- Active status
  is_active boolean NOT NULL DEFAULT true,
  
  -- Collection reference (only for slide_type = 'collection')
  collection_address text,
  
  -- Custom content (for events and adverts)
  title text,
  subtitle text,
  description text,
  
  -- Images
  image_url text, -- Main image (profile/logo)
  banner_url text NOT NULL, -- Hero banner image (required)
  
  -- Link/CTA
  link_url text, -- Where to navigate when clicked
  link_text text, -- CTA button text (e.g., "Learn More", "Mint Now")
  
  -- Stats display (optional, for events/adverts)
  stat1_label text, -- e.g., "Total Volume"
  stat1_value text, -- e.g., "1.2M G"
  stat2_label text, -- e.g., "Floor Price"
  stat2_value text, -- e.g., "100 G"
  
  -- Scheduling (optional)
  start_date timestamptz, -- When to start showing
  end_date timestamptz,   -- When to stop showing
  
  -- Metadata
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_hero_slides_active ON public.hero_slides(is_active);
CREATE INDEX IF NOT EXISTS idx_hero_slides_priority ON public.hero_slides(priority);
CREATE INDEX IF NOT EXISTS idx_hero_slides_type ON public.hero_slides(slide_type);
CREATE INDEX IF NOT EXISTS idx_hero_slides_collection ON public.hero_slides(collection_address);
CREATE INDEX IF NOT EXISTS idx_hero_slides_dates ON public.hero_slides(start_date, end_date);

-- RLS Policies
ALTER TABLE public.hero_slides ENABLE ROW LEVEL SECURITY;

-- Public can view active slides
CREATE POLICY "Anyone can view active hero slides"
  ON public.hero_slides
  FOR SELECT
  USING (
    is_active = true 
    AND (start_date IS NULL OR start_date <= now())
    AND (end_date IS NULL OR end_date >= now())
  );

-- Only admins can insert/update/delete
CREATE POLICY "Admins can manage hero slides"
  ON public.hero_slides
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      INNER JOIN public.admin_wallets aw ON LOWER(u.wallet_address) = LOWER(aw.wallet_address)
      WHERE LOWER(u.wallet_address) = LOWER(current_setting('request.jwt.claim.wallet_address', true))
      AND (aw.privileges->>'platform_admin')::boolean = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      INNER JOIN public.admin_wallets aw ON LOWER(u.wallet_address) = LOWER(aw.wallet_address)
      WHERE LOWER(u.wallet_address) = LOWER(current_setting('request.jwt.claim.wallet_address', true))
      AND (aw.privileges->>'platform_admin')::boolean = true
    )
  );

-- Function to auto-update updated_at
CREATE OR REPLACE FUNCTION update_hero_slides_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER hero_slides_updated_at
  BEFORE UPDATE ON public.hero_slides
  FOR EACH ROW
  EXECUTE FUNCTION update_hero_slides_updated_at();

-- Add some example data
INSERT INTO public.hero_slides (slide_type, priority, title, subtitle, banner_url, link_url, link_text, stat1_label, stat1_value, stat2_label, stat2_value)
VALUES 
  (
    'event',
    1,
    'Lumio NFT Launch Event',
    'Join us for the biggest NFT drop of the year',
    'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=1200',
    '/collections',
    'Explore Collections',
    'Total Prizes',
    '10,000 G',
    'Participants',
    '500+'
  ),
  (
    'advert',
    2,
    'List Your NFT Today',
    'Zero gas fees for the first 100 listings',
    'https://images.unsplash.com/photo-1620321023374-d1a68fbc720d?w=1200',
    '/create',
    'Start Creating',
    'Platform Fee',
    '2.5%',
    'Active Users',
    '10K+'
  );

COMMENT ON TABLE public.hero_slides IS 'Flexible hero carousel slides supporting collections, events, and advertisements';
COMMENT ON COLUMN public.hero_slides.slide_type IS 'Type of slide: collection (links to collection), event (announcement/event), advert (promotional content)';
COMMENT ON COLUMN public.hero_slides.priority IS 'Display order - lower numbers shown first';
COMMENT ON COLUMN public.hero_slides.collection_address IS 'Collection address (only used when slide_type = collection)';
COMMENT ON COLUMN public.hero_slides.banner_url IS 'Main hero banner image (required, 16:9 aspect ratio recommended)';
COMMENT ON COLUMN public.hero_slides.link_url IS 'URL to navigate to when slide is clicked (can be internal /path or external https://)';
