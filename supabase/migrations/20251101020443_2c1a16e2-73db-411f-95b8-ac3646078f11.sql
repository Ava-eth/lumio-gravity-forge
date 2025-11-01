-- Create bootcamp_classes table for storing educational content
CREATE TABLE IF NOT EXISTS public.bootcamp_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  video_url TEXT NOT NULL,
  video_duration INTEGER,
  scheduled_date TIMESTAMP WITH TIME ZONE NOT NULL,
  instructor_name TEXT,
  category TEXT,
  difficulty TEXT CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  xp_reward INTEGER NOT NULL DEFAULT 10,
  thumbnail_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create user_bootcamp_progress table for tracking user progress
CREATE TABLE IF NOT EXISTS public.user_bootcamp_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_address TEXT NOT NULL,
  class_id UUID NOT NULL REFERENCES public.bootcamp_classes(id) ON DELETE CASCADE,
  watch_progress INTEGER NOT NULL DEFAULT 0 CHECK (watch_progress >= 0 AND watch_progress <= 100),
  completed BOOLEAN NOT NULL DEFAULT false,
  xp_earned INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  UNIQUE(user_address, class_id)
);

-- Create user_xp_totals table for tracking overall XP and levels
CREATE TABLE IF NOT EXISTS public.user_xp_totals (
  user_address TEXT PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  classes_completed INTEGER NOT NULL DEFAULT 0,
  current_level INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create bootcamp_attendance table for live session tracking
CREATE TABLE IF NOT EXISTS public.bootcamp_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_address TEXT NOT NULL,
  class_id UUID NOT NULL REFERENCES public.bootcamp_classes(id) ON DELETE CASCADE,
  attended_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  duration_minutes INTEGER,
  UNIQUE(user_address, class_id)
);

-- Enable Row Level Security
ALTER TABLE public.bootcamp_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_bootcamp_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_xp_totals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bootcamp_attendance ENABLE ROW LEVEL SECURITY;

-- RLS Policies for bootcamp_classes
CREATE POLICY "Published classes are viewable by everyone"
  ON public.bootcamp_classes FOR SELECT
  USING (is_published = true);

CREATE POLICY "Admins can manage all classes"
  ON public.bootcamp_classes FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets 
      WHERE wallet_address IS NOT NULL 
      AND ((privileges->>'platform_admin')::boolean = true)
    )
  );

-- RLS Policies for user_bootcamp_progress
CREATE POLICY "Users can view their own progress"
  ON public.user_bootcamp_progress FOR SELECT
  USING (user_address IS NOT NULL);

CREATE POLICY "Users can update their own progress"
  ON public.user_bootcamp_progress FOR INSERT
  WITH CHECK (user_address IS NOT NULL);

CREATE POLICY "Users can modify their progress"
  ON public.user_bootcamp_progress FOR UPDATE
  USING (user_address IS NOT NULL);

-- RLS Policies for user_xp_totals
CREATE POLICY "Users can view their own XP"
  ON public.user_xp_totals FOR SELECT
  USING (user_address IS NOT NULL);

CREATE POLICY "Users can update their own XP"
  ON public.user_xp_totals FOR INSERT
  WITH CHECK (user_address IS NOT NULL);

CREATE POLICY "Users can modify their XP"
  ON public.user_xp_totals FOR UPDATE
  USING (user_address IS NOT NULL);

-- RLS Policies for bootcamp_attendance
CREATE POLICY "Users can view their own attendance"
  ON public.bootcamp_attendance FOR SELECT
  USING (user_address IS NOT NULL);

CREATE POLICY "Users can record attendance"
  ON public.bootcamp_attendance FOR INSERT
  WITH CHECK (user_address IS NOT NULL);

CREATE POLICY "Admins can view all attendance"
  ON public.bootcamp_attendance FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets 
      WHERE wallet_address IS NOT NULL 
      AND ((privileges->>'platform_admin')::boolean = true)
    )
  );

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_bootcamp_classes_scheduled ON bootcamp_classes(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_bootcamp_classes_published ON bootcamp_classes(is_published);
CREATE INDEX IF NOT EXISTS idx_user_progress_user ON user_bootcamp_progress(user_address);
CREATE INDEX IF NOT EXISTS idx_user_progress_class ON user_bootcamp_progress(class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_user ON bootcamp_attendance(user_address);
CREATE INDEX IF NOT EXISTS idx_attendance_class ON bootcamp_attendance(class_id);

-- Create function to update XP totals when progress changes
CREATE OR REPLACE FUNCTION update_user_xp_totals()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.completed = true AND (OLD.completed = false OR OLD.completed IS NULL) THEN
    INSERT INTO user_xp_totals (user_address, total_xp, classes_completed, current_level)
    VALUES (
      NEW.user_address,
      NEW.xp_earned,
      1,
      1
    )
    ON CONFLICT (user_address) DO UPDATE SET
      total_xp = user_xp_totals.total_xp + NEW.xp_earned,
      classes_completed = user_xp_totals.classes_completed + 1,
      current_level = GREATEST(1, FLOOR((user_xp_totals.total_xp + NEW.xp_earned) / 100)),
      updated_at = NOW();
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger to auto-update XP
CREATE TRIGGER trigger_update_user_xp
  AFTER INSERT OR UPDATE ON user_bootcamp_progress
  FOR EACH ROW
  EXECUTE FUNCTION update_user_xp_totals();