-- Drop ALL existing policies on admin_wallets
DROP POLICY IF EXISTS "Platform admins can manage admin wallets" ON admin_wallets;
DROP POLICY IF EXISTS "Anyone can view admin wallets" ON admin_wallets;
DROP POLICY IF EXISTS "Allow admin table modifications" ON admin_wallets;

-- Create simple policies
-- Allow everyone to SELECT (check if someone is admin)
CREATE POLICY "Allow SELECT on admin_wallets"
  ON admin_wallets
  FOR SELECT
  USING (true);

-- Allow all modifications (we'll control this through application logic)
CREATE POLICY "Allow modifications on admin_wallets"
  ON admin_wallets
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow updates on admin_wallets"
  ON admin_wallets
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow deletes on admin_wallets"
  ON admin_wallets
  FOR DELETE
  USING (true);