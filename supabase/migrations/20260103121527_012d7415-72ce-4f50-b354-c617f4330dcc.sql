-- Insert missing reward sections for Mystery Boxes and Lumio Doll
INSERT INTO reward_sections (slug, title, description, icon, display_order, is_active, badge_text)
VALUES 
  ('mystery-boxes', 'Mystery Boxes', 'Open mystery boxes to win LP, boosts, and rare rewards', 'Package', 4, true, 'Hot'),
  ('lumio-doll', 'Lumio Doll', 'Risk it all in the Lumio Doll game - peel layers to win big', 'Gamepad2', 6, true, NULL),
  ('overview', 'Overview', 'Your rewards dashboard', 'LayoutDashboard', 0, true, NULL)
ON CONFLICT (slug) DO NOTHING;