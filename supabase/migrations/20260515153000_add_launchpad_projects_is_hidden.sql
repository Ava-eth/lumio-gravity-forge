-- Add explicit visibility flag for launchpad projects
-- This keeps status constrained to valid launch states while allowing admins to hide projects from public views.

ALTER TABLE public.launchpad_projects
  ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN DEFAULT false;

UPDATE public.launchpad_projects
SET is_hidden = false
WHERE is_hidden IS NULL;

CREATE INDEX IF NOT EXISTS idx_launchpad_projects_is_hidden
  ON public.launchpad_projects(is_hidden)
  WHERE is_hidden = true;

COMMENT ON COLUMN public.launchpad_projects.is_hidden IS
  'When true, this launchpad project is hidden from public launchpad views without changing its launch status.';