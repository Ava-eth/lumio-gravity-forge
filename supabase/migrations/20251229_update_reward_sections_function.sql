-- Update get_reward_sections_with_cards function to include spotlight fields
CREATE OR REPLACE FUNCTION get_reward_sections_with_cards()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', s.id,
      'slug', s.slug,
      'title', s.title,
      'description', s.description,
      'icon', s.icon,
      'badge_text', s.badge_text,
      'display_order', s.display_order,
      'cards', (
        SELECT COALESCE(jsonb_agg(
          jsonb_build_object(
            'id', c.id,
            'title', c.title,
            'description', c.description,
            'image_url', c.image_url,
            'lp_amount', c.lp_amount,
            'interval_type', c.interval_type,
            'interval_value', c.interval_value,
            'requirement_type', c.requirement_type,
            'requirement_value', c.requirement_value,
            'button_text', c.button_text,
            'display_order', c.display_order,
            'total_claims', c.total_claims,
            'is_featured', c.is_featured,
            'gradient_from', c.gradient_from,
            'gradient_to', c.gradient_to,
            'banner_image_url', c.banner_image_url
          ) ORDER BY c.display_order
        ), '[]'::jsonb)
        FROM reward_cards c
        WHERE c.section_id = s.id AND c.is_active = true
      )
    ) ORDER BY s.display_order
  )
  INTO v_result
  FROM reward_sections s
  WHERE s.is_active = true;
  
  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$;

-- Add a dedicated function to get the featured reward for spotlight
CREATE OR REPLACE FUNCTION get_featured_reward()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT jsonb_build_object(
    'id', c.id,
    'title', c.title,
    'description', c.description,
    'image_url', c.image_url,
    'banner_image_url', c.banner_image_url,
    'reward_amount', c.lp_amount,
    'gradient_from', COALESCE(c.gradient_from, '#F97316'),
    'gradient_to', COALESCE(c.gradient_to, '#FB923C'),
    'is_featured', c.is_featured,
    'requirement_type', c.requirement_type,
    'requirement_value', c.requirement_value
  )
  INTO v_result
  FROM reward_cards c
  WHERE c.is_featured = true 
    AND c.is_active = true
  ORDER BY c.updated_at DESC
  LIMIT 1;
  
  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION get_featured_reward IS 'Returns the currently featured reward for the spotlight banner';

