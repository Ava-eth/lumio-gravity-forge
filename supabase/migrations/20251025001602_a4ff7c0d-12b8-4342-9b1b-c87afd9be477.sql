-- Create table for About Us page content
CREATE TABLE IF NOT EXISTS public.about_us_content (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  section_id TEXT NOT NULL UNIQUE,
  section_label TEXT NOT NULL,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  section_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add comment
COMMENT ON TABLE public.about_us_content IS 'Stores editable content for the About Us page';

-- Insert default content based on current About.tsx structure
INSERT INTO public.about_us_content (section_id, section_label, content, section_order) VALUES
('banner', 'Banner', '{"image_url": "https://imgur.com/DBGHm1e.png", "alt_text": "Lumio banner"}'::jsonb, 0),
('intro', 'About LUMIO', '{
  "title": "Introduction",
  "title_size": "4xl",
  "text_align": "center",
  "content": "Lumio emerges as the inaugural decentralized marketplace on the Gravity Layer-1 blockchain, purpose-built to advance the frontiers of non-fungible token (NFT) innovation. Creative ownership has too often been diluted or undervalued, Lumio restores agency to artists, collectors, and innovators by embedding royalties, rewards, and equitable distribution mechanisms at the protocol level.",
  "content_size": "lg",
  "content_color": "muted-foreground"
}'::jsonb, 1),
('mission', 'Our Mission', '{
  "title": "Our Mission",
  "title_size": "3xl",
  "icon": "Target",
  "text_align": "left",
  "content": "Lumio empowers creators and collectors by embedding royalties and fair rewards directly into the blockchain. It is not just an NFT marketplace — it is a creative economy where everyone wins.",
  "content_size": "lg",
  "content_color": "muted-foreground",
  "subsections": [
    {
      "title": "For Creators",
      "title_size": "xl",
      "items": [
        "Deploy your NFT contracts easily",
        "Upload assets to IPFS",
        "Set royalties and mint prices",
        "Host whitelist and public mints",
        "Track sales performance"
      ]
    },
    {
      "title": "For Collectors",
      "title_size": "xl",
      "items": [
        "Discover verified creators and top drops",
        "Trade NFTs with ultra-low fees",
        "Join live mints and limited collections",
        "Showcase your collection publicly"
      ]
    }
  ]
}'::jsonb, 2),
('values', 'Built With Purpose', '{
  "title": "Built With Purpose",
  "title_size": "3xl",
  "text_align": "center",
  "cards": [
    {
      "icon": "Shield",
      "title": "Security",
      "description": "Audited by Galxe, with continuous reviews from Slowmist and 0xGuard."
    },
    {
      "icon": "Users",
      "title": "Creator Focused",
      "description": "Empowering verified creators with full control over their smart contracts and metadata."
    },
    {
      "icon": "Zap",
      "title": "Fast & Efficient",
      "description": "Powered by Gravity ultra-fast transaction engine for near-instant mints."
    },
    {
      "icon": "Heart",
      "title": "Community Driven",
      "description": "Shaped by community input, open governance, and DAO collaboration."
    },
    {
      "icon": "Rocket",
      "title": "Innovation",
      "description": "Features like batch minting, live events, and adaptive royalties."
    },
    {
      "icon": "Globe",
      "title": "Transparency",
      "description": "Open data, fair fees, and 100% on-chain validation."
    }
  ]
}'::jsonb, 3),
('features', 'What We Offer', '{
  "title": "What We Offer",
  "title_size": "3xl",
  "text_align": "center",
  "subsections": [
    {
      "title": "For Creators",
      "title_size": "xl",
      "items": [
        "Deploy your NFT contracts easily",
        "Upload assets to IPFS",
        "Set royalties and mint prices",
        "Host whitelist and public mints",
        "Track sales performance"
      ]
    },
    {
      "title": "For Collectors",
      "title_size": "xl",
      "items": [
        "Discover verified creators and top drops",
        "Trade NFTs with ultra-low fees",
        "Join live mints and limited collections",
        "Showcase your collection publicly"
      ]
    }
  ]
}'::jsonb, 4),
('community', 'Join Our Community', '{
  "title": "Join Our Community",
  "title_size": "3xl",
  "text_align": "center",
  "content": "Whether you are minting your first NFT or hunting the next big drop, Lumio is your creative hub on Gravity Chain. Join our Discord, follow updates, and shape the NFT future.",
  "content_size": "lg",
  "content_color": "muted-foreground"
}'::jsonb, 5),
('developers', 'Developers & API', '{
  "title": "Developers & API",
  "title_size": "3xl",
  "icon": "Code",
  "text_align": "left",
  "content": "Build on top of Lumio with open APIs, SDKs, and ready-to-use smart contract templates. From automation to analytics — extend Lumio your way.",
  "content_size": "lg",
  "content_color": "muted-foreground",
  "card": {
    "title": "Resources",
    "title_size": "xl",
    "items": [
      "REST & GraphQL APIs for NFT data",
      "SDKs for React, Next.js, and Ethers.js",
      "Testnet endpoints for Gravity developers",
      "Docs available at docs.lumio.xyz"
    ]
  }
}'::jsonb, 6),
('rewards', 'Rewards & Commission', '{
  "title": "Rewards & Commission",
  "title_size": "3xl",
  "icon": "Coins",
  "text_align": "left",
  "content": "Earn rewards by creating, trading, and engaging with the Lumio ecosystem. Every transaction contributes to your $LUM earnings.",
  "content_size": "lg",
  "content_color": "muted-foreground",
  "items": [
    "Royalties on every verified sale",
    "Cashback for active collectors",
    "Referral bonuses for onboarding creators",
    "Seasonal staking and governance rewards"
  ]
}'::jsonb, 7),
('faq', 'FAQ', '{
  "title": "Frequently Asked Questions",
  "title_size": "3xl",
  "text_align": "center",
  "faqs": [
    {
      "question": "What makes Lumio different?",
      "answer": "Lumio is powered by Gravity Layer-1 with on-chain royalties, instant settlements, and transparent governance — built for fairness from the ground up."
    },
    {
      "question": "Can I deploy my own NFT collection?",
      "answer": "Yes. Lumio provides a seamless creator dashboard for launching verified NFT contracts with no coding required."
    },
    {
      "question": "How do royalties work?",
      "answer": "Royalties are written directly into smart contracts, ensuring that creators earn automatically on every resale."
    },
    {
      "question": "How do I earn $LUM rewards?",
      "answer": "By trading, minting, or referring others. Your actions generate points redeemable for $LUM tokens and community perks."
    }
  ]
}'::jsonb, 8);

-- Enable Row Level Security
ALTER TABLE public.about_us_content ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can read
CREATE POLICY "Anyone can read about us content"
  ON public.about_us_content
  FOR SELECT
  USING (true);

-- Policy: Only platform admins can modify
CREATE POLICY "Only platform admins can modify about us content"
  ON public.about_us_content
  FOR ALL
  USING (public.is_platform_admin((SELECT wallet_address FROM users WHERE id = auth.uid())));

-- Create trigger for updated_at
CREATE TRIGGER update_about_us_content_updated_at
  BEFORE UPDATE ON public.about_us_content
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();