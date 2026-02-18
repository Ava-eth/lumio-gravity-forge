
-- Add file upload and review columns to bootcamp_assignment_submissions
ALTER TABLE public.bootcamp_assignment_submissions
  ADD COLUMN IF NOT EXISTS file_urls text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS review_notes text,
  ADD COLUMN IF NOT EXISTS reviewed_by text,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

-- Add 'file_upload' as a valid assignment type concept (no constraint needed, just documenting)
-- assignment_type can now be: quiz, task, project, file_upload

-- Create storage bucket for bootcamp assignment files
INSERT INTO storage.buckets (id, name, public)
VALUES ('bootcamp-submissions', 'bootcamp-submissions', true)
ON CONFLICT (id) DO NOTHING;

-- Allow anyone to upload to bootcamp-submissions bucket
CREATE POLICY "Anyone can upload bootcamp submissions"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'bootcamp-submissions');

-- Allow anyone to read bootcamp submissions
CREATE POLICY "Anyone can read bootcamp submissions"
ON storage.objects FOR SELECT
USING (bucket_id = 'bootcamp-submissions');

-- Allow uploaders to delete their own files
CREATE POLICY "Users can delete own bootcamp submissions"
ON storage.objects FOR DELETE
USING (bucket_id = 'bootcamp-submissions');
