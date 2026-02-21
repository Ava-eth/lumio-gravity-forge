
-- Create the increment_launchpad_stats RPC function
-- This atomically increments raised_amount and participants_count for a project
CREATE OR REPLACE FUNCTION public.increment_launchpad_stats(
  p_project_id UUID,
  p_amount NUMERIC
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE launchpad_projects
  SET
    raised_amount = raised_amount + p_amount,
    participants_count = (
      SELECT COUNT(DISTINCT contributor_wallet)
      FROM launchpad_contributions
      WHERE project_id = p_project_id
    ),
    updated_at = now()
  WHERE id = p_project_id;
END;
$$;
