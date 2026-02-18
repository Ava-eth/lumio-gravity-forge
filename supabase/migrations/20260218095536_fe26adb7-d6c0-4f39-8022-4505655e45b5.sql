
-- Bootcamp class assignments/tests
CREATE TABLE public.bootcamp_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  class_id UUID NOT NULL REFERENCES public.bootcamp_classes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  assignment_type TEXT NOT NULL DEFAULT 'quiz' CHECK (assignment_type IN ('quiz', 'task', 'project')),
  is_compulsory BOOLEAN NOT NULL DEFAULT false,
  passing_score INTEGER DEFAULT 70,
  max_attempts INTEGER DEFAULT 3,
  questions JSONB DEFAULT '[]'::jsonb,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.bootcamp_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active assignments"
  ON public.bootcamp_assignments FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can manage assignments"
  ON public.bootcamp_assignments FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_wallets
      WHERE wallet_address = current_setting('request.headers', true)::json->>'x-wallet-address'
    )
  );

-- User assignment submissions
CREATE TABLE public.bootcamp_assignment_submissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  assignment_id UUID NOT NULL REFERENCES public.bootcamp_assignments(id) ON DELETE CASCADE,
  user_address TEXT NOT NULL,
  answers JSONB DEFAULT '[]'::jsonb,
  score INTEGER DEFAULT 0,
  passed BOOLEAN NOT NULL DEFAULT false,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.bootcamp_assignment_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own submissions"
  ON public.bootcamp_assignment_submissions FOR SELECT
  USING (true);

CREATE POLICY "Users can insert own submissions"
  ON public.bootcamp_assignment_submissions FOR INSERT
  WITH CHECK (true);

-- Bootcamp page content (admin-managed sections)
CREATE TABLE public.bootcamp_page_content (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  section_key TEXT NOT NULL UNIQUE,
  section_label TEXT NOT NULL,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by TEXT
);

ALTER TABLE public.bootcamp_page_content ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read bootcamp page content"
  ON public.bootcamp_page_content FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage bootcamp page content"
  ON public.bootcamp_page_content FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_wallets
      WHERE wallet_address = current_setting('request.headers', true)::json->>'x-wallet-address'
    )
  );

-- Seed default page content sections
INSERT INTO public.bootcamp_page_content (section_key, section_label, content, sort_order) VALUES
('spotlight', 'Hero Spotlight', '{"slides": [{"title": "Welcome to Lumio Bootcamp", "description": "Your gateway to mastering NFT creation and launching successful projects on Gravity Chain", "gradient": "from-blue-500 to-purple-500"}, {"title": "Learn & Build", "description": "Master NFT collection creation, smart contracts, metadata management, and community building", "gradient": "from-purple-500 to-pink-500"}, {"title": "Community Support", "description": "Get guidance on website development, marketing strategies, and Galxe Passport verification", "gradient": "from-pink-500 to-red-500"}, {"title": "Earn Rewards", "description": "Complete modules to earn LP, level up, and unlock exclusive rewards and recognition", "gradient": "from-red-500 to-orange-500"}]}'::jsonb, 1),
('overview', 'Bootcamp Overview', '{"description": "The Lumio Bootcamp is designed to empower creators and NFT projects to successfully launch and grow on the Gravity Chain ecosystem. Whether you are a first-time creator or an experienced developer, our comprehensive curriculum will guide you through every step of building a thriving NFT community.", "cards": [{"label": "Launch Projects", "desc": "Deploy your NFT collections on Gravity Chain"}, {"label": "Build Community", "desc": "Engage and grow your collector base"}, {"label": "Earn Rewards", "desc": "Get recognized and rewarded for progress"}]}'::jsonb, 2),
('modules', 'Learning Modules', '{"modules": [{"title": "NFT Collection Creation", "desc": "Deploy ERC-721 collections, configure minting parameters, and manage supply limits", "level": "Beginner"}, {"title": "Metadata Management", "desc": "Master IPFS storage, metadata standards, and image optimization for your NFTs", "level": "Intermediate"}, {"title": "Galxe Passport Verification", "desc": "Integrate Galxe Passport for sybil resistance and exclusive holder benefits", "level": "Advanced"}, {"title": "Smart Contract Development", "desc": "Build custom NFT contracts with advanced features like staking, airdrops, and utilities", "level": "Advanced"}, {"title": "Community Building", "desc": "Strategies for growing Discord, Twitter, and engaging your collector community", "level": "Beginner"}, {"title": "Website Development", "desc": "Build your project website with minting pages, galleries, and roadmap displays", "level": "Intermediate"}, {"title": "Marketing Strategies", "desc": "Learn effective promotion tactics, partnership opportunities, and growth hacking", "level": "Intermediate"}, {"title": "Project Analytics", "desc": "Track metrics, analyze holder behavior, and optimize your project strategy", "level": "Advanced"}]}'::jsonb, 3),
('rewards', 'Incentives & Rewards', '{"cards": [{"title": "LP System", "desc": "Earn LP for completing modules and level up your profile"}, {"title": "Certificates", "desc": "Receive NFT certificates upon completing bootcamp"}, {"title": "Leaderboards", "desc": "Compete with peers and showcase your achievements"}, {"title": "Verified Badge", "desc": "Graduate projects get verified status on Lumio"}], "benefits": ["Priority spotlight placement on Lumio homepage", "Verified creator badge and collection verification", "Access to exclusive creator network and partnerships", "Marketing support and promotional campaigns", "Technical support and development guidance"]}'::jsonb, 4);

-- Add lp_reward column to bootcamp_classes (keeping xp_reward for backwards compat)
ALTER TABLE public.bootcamp_classes ADD COLUMN IF NOT EXISTS lp_reward INTEGER NOT NULL DEFAULT 1000;

-- Create indexes
CREATE INDEX idx_bootcamp_assignments_class_id ON public.bootcamp_assignments(class_id);
CREATE INDEX idx_bootcamp_assignment_submissions_user ON public.bootcamp_assignment_submissions(user_address, assignment_id);
CREATE INDEX idx_bootcamp_page_content_key ON public.bootcamp_page_content(section_key);
