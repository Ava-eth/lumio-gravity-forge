-- Add has_g_domain column to users table
ALTER TABLE public.users 
ADD COLUMN has_g_domain boolean DEFAULT false;

-- Update existing users who have .g domains in their display_name
UPDATE public.users 
SET has_g_domain = true 
WHERE display_name IS NOT NULL 
  AND display_name LIKE '%.g';

-- Add comment for documentation
COMMENT ON COLUMN public.users.has_g_domain IS 'Indicates if user owns a .g domain on Gravity chain';