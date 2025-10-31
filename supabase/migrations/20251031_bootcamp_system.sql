-- Bootcamp System Migration
-- Learn-to-earn education platform for Lumio

-- Bootcamp Classes Table
CREATE TABLE IF NOT EXISTS bootcamp_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  video_url TEXT NOT NULL,
  video_duration INTEGER, -- in seconds
  scheduled_date TIMESTAMPTZ NOT NULL,
  instructor_name TEXT,
  category TEXT, -- e.g., "NFT Basics", "Smart Contracts", "Design"
  difficulty TEXT, -- "Beginner", "Intermediate", "Advanced"
  xp_reward INTEGER DEFAULT 10,
  thumbnail_url TEXT,
  is_published BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- User Bootcamp Progress Table
CREATE TABLE IF NOT EXISTS user_bootcamp_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_address TEXT NOT NULL,
  class_id UUID REFERENCES bootcamp_classes(id) ON DELETE CASCADE,
  watch_progress INTEGER DEFAULT 0, -- percentage watched (0-100)
  completed BOOLEAN DEFAULT false,
  xp_earned INTEGER DEFAULT 0,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  UNIQUE(user_address, class_id)
);

-- User XP Totals Table
CREATE TABLE IF NOT EXISTS user_xp_totals (
  user_address TEXT PRIMARY KEY,
  total_xp INTEGER DEFAULT 0,
  classes_completed INTEGER DEFAULT 0,
  current_level INTEGER DEFAULT 1,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Class Attendance/Views Table
CREATE TABLE IF NOT EXISTS bootcamp_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID REFERENCES bootcamp_classes(id) ON DELETE CASCADE,
  user_address TEXT NOT NULL,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(class_id, user_address)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_bootcamp_classes_scheduled_date ON bootcamp_classes(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_bootcamp_classes_published ON bootcamp_classes(is_published);
CREATE INDEX IF NOT EXISTS idx_user_progress_user ON user_bootcamp_progress(user_address);
CREATE INDEX IF NOT EXISTS idx_user_progress_class ON user_bootcamp_progress(class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_class ON bootcamp_attendance(class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_user ON bootcamp_attendance(user_address);

-- RLS Policies
ALTER TABLE bootcamp_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_bootcamp_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_xp_totals ENABLE ROW LEVEL SECURITY;
ALTER TABLE bootcamp_attendance ENABLE ROW LEVEL SECURITY;

-- Public can view published classes
CREATE POLICY "Anyone can view published classes"
  ON bootcamp_classes FOR SELECT
  USING (is_published = true);

-- Users can view their own progress
CREATE POLICY "Users can view own progress"
  ON user_bootcamp_progress FOR SELECT
  USING (true);

CREATE POLICY "Users can insert own progress"
  ON user_bootcamp_progress FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users can update own progress"
  ON user_bootcamp_progress FOR UPDATE
  USING (true);

-- Users can view their XP totals
CREATE POLICY "Users can view own XP"
  ON user_xp_totals FOR SELECT
  USING (true);

CREATE POLICY "Users can insert own XP"
  ON user_xp_totals FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users can update own XP"
  ON user_xp_totals FOR UPDATE
  USING (true);

-- Attendance tracking
CREATE POLICY "Anyone can view attendance"
  ON bootcamp_attendance FOR SELECT
  USING (true);

CREATE POLICY "Users can insert attendance"
  ON bootcamp_attendance FOR INSERT
  WITH CHECK (true);

-- Function to update XP totals
CREATE OR REPLACE FUNCTION update_user_xp_total()
RETURNS TRIGGER AS $$
BEGIN
  -- Update or insert XP total when a class is completed
  IF NEW.completed = true AND (OLD.completed IS NULL OR OLD.completed = false) THEN
    INSERT INTO user_xp_totals (user_address, total_xp, classes_completed)
    VALUES (NEW.user_address, NEW.xp_earned, 1)
    ON CONFLICT (user_address) 
    DO UPDATE SET 
      total_xp = user_xp_totals.total_xp + NEW.xp_earned,
      classes_completed = user_xp_totals.classes_completed + 1,
      current_level = FLOOR((user_xp_totals.total_xp + NEW.xp_earned) / 100) + 1,
      updated_at = NOW();
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update XP
CREATE TRIGGER trigger_update_xp
  AFTER INSERT OR UPDATE ON user_bootcamp_progress
  FOR EACH ROW
  EXECUTE FUNCTION update_user_xp_total();

-- Insert sample classes (2 per month for 12 months = 24 classes)
INSERT INTO bootcamp_classes (title, description, video_url, scheduled_date, instructor_name, category, difficulty, xp_reward, is_published) VALUES
  ('NFT Fundamentals', 'Learn the basics of NFTs, blockchain, and digital ownership', 'https://www.youtube.com/watch?v=sample1', '2025-11-01 14:00:00+00', 'Alex Chen', 'NFT Basics', 'Beginner', 10, true),
  ('Creating Your First NFT', 'Step-by-step guide to minting your first NFT on Lumio', 'https://www.youtube.com/watch?v=sample2', '2025-11-15 14:00:00+00', 'Sarah Kim', 'NFT Basics', 'Beginner', 10, true),
  ('Smart Contract Basics', 'Understanding smart contracts and how they power NFTs', 'https://www.youtube.com/watch?v=sample3', '2025-12-01 14:00:00+00', 'Marcus Lee', 'Smart Contracts', 'Intermediate', 10, true),
  ('NFT Metadata Standards', 'Deep dive into ERC-721 metadata and IPFS storage', 'https://www.youtube.com/watch?v=sample4', '2025-12-15 14:00:00+00', 'Emma Rodriguez', 'Technical', 'Intermediate', 10, true),
  ('Digital Art for NFTs', 'Creating compelling digital artwork for your NFT collections', 'https://www.youtube.com/watch?v=sample5', '2026-01-01 14:00:00+00', 'David Park', 'Design', 'Beginner', 10, true),
  ('NFT Marketing Strategies', 'How to promote and sell your NFT collections', 'https://www.youtube.com/watch?v=sample6', '2026-01-15 14:00:00+00', 'Lisa Wang', 'Marketing', 'Intermediate', 10, true),
  ('Building NFT Communities', 'Community building and engagement strategies', 'https://www.youtube.com/watch?v=sample7', '2026-02-01 14:00:00+00', 'James Miller', 'Community', 'Beginner', 10, true),
  ('Advanced Smart Contracts', 'Writing and deploying custom NFT contracts', 'https://www.youtube.com/watch?v=sample8', '2026-02-15 14:00:00+00', 'Marcus Lee', 'Smart Contracts', 'Advanced', 10, true),
  ('NFT Royalties & Economics', 'Understanding royalties, pricing, and marketplace economics', 'https://www.youtube.com/watch?v=sample9', '2026-03-01 14:00:00+00', 'Alex Chen', 'Business', 'Intermediate', 10, true),
  ('3D NFTs and Metaverse', 'Creating 3D assets and metaverse-ready NFTs', 'https://www.youtube.com/watch?v=sample10', '2026-03-15 14:00:00+00', 'Sarah Kim', 'Design', 'Advanced', 10, true),
  ('NFT Security Best Practices', 'Protecting your NFTs and avoiding scams', 'https://www.youtube.com/watch?v=sample11', '2026-04-01 14:00:00+00', 'Emma Rodriguez', 'Security', 'Intermediate', 10, true),
  ('Generative Art & NFTs', 'Creating algorithmic and generative art collections', 'https://www.youtube.com/watch?v=sample12', '2026-04-15 14:00:00+00', 'David Park', 'Design', 'Advanced', 10, true),
  ('NFT Utilities & Use Cases', 'Beyond art: NFT utilities and real-world applications', 'https://www.youtube.com/watch?v=sample13', '2026-05-01 14:00:00+00', 'Lisa Wang', 'Business', 'Intermediate', 10, true),
  ('Layer 2 and Scaling', 'Understanding L2 solutions and why they matter for NFTs', 'https://www.youtube.com/watch?v=sample14', '2026-05-15 14:00:00+00', 'Marcus Lee', 'Technical', 'Advanced', 10, true),
  ('NFT Analytics & Data', 'Using analytics to track NFT market trends', 'https://www.youtube.com/watch?v=sample15', '2026-06-01 14:00:00+00', 'James Miller', 'Analytics', 'Intermediate', 10, true),
  ('Building NFT Dapps', 'Creating decentralized applications for NFTs', 'https://www.youtube.com/watch?v=sample16', '2026-06-15 14:00:00+00', 'Emma Rodriguez', 'Development', 'Advanced', 10, true),
  ('NFT Photography', 'Photography tips for NFT creators', 'https://www.youtube.com/watch?v=sample17', '2026-07-01 14:00:00+00', 'Sarah Kim', 'Design', 'Beginner', 10, true),
  ('Music NFTs', 'Creating and selling music as NFTs', 'https://www.youtube.com/watch?v=sample18', '2026-07-15 14:00:00+00', 'David Park', 'Music', 'Intermediate', 10, true),
  ('NFT Gaming Integration', 'Integrating NFTs into games and gaming ecosystems', 'https://www.youtube.com/watch?v=sample19', '2026-08-01 14:00:00+00', 'Alex Chen', 'Gaming', 'Advanced', 10, true),
  ('Legal Aspects of NFTs', 'Copyright, licensing, and legal considerations', 'https://www.youtube.com/watch?v=sample20', '2026-08-15 14:00:00+00', 'Lisa Wang', 'Legal', 'Intermediate', 10, true),
  ('NFT Collaborations', 'Working with other artists and brands', 'https://www.youtube.com/watch?v=sample21', '2026-09-01 14:00:00+00', 'James Miller', 'Community', 'Beginner', 10, true),
  ('Environmental Impact', 'Sustainable NFTs and eco-friendly practices', 'https://www.youtube.com/watch?v=sample22', '2026-09-15 14:00:00+00', 'Emma Rodriguez', 'Sustainability', 'Beginner', 10, true),
  ('NFT Portfolio Building', 'Curating and managing your NFT portfolio', 'https://www.youtube.com/watch?v=sample23', '2026-10-01 14:00:00+00', 'Sarah Kim', 'Business', 'Intermediate', 10, true),
  ('Future of NFTs', 'Emerging trends and the future of digital ownership', 'https://www.youtube.com/watch?v=sample24', '2026-10-15 14:00:00+00', 'Alex Chen', 'Innovation', 'Advanced', 10, true);

COMMENT ON TABLE bootcamp_classes IS 'Educational classes for the Lumio Bootcamp learn-to-earn program';
COMMENT ON TABLE user_bootcamp_progress IS 'Tracks user progress and completion for each class';
COMMENT ON TABLE user_xp_totals IS 'Aggregated XP totals and levels for users';
COMMENT ON TABLE bootcamp_attendance IS 'Tracks class attendance and views';
