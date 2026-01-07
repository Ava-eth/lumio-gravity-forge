-- Add LP History section to reward_sections
INSERT INTO reward_sections (slug, title, description, icon, display_order, is_active, badge_text)
VALUES 
  ('lp-history', 'LP History', 'Track all your LP earnings and spending', 'History', 8, true, 'NEW')
ON CONFLICT (slug) DO NOTHING;
