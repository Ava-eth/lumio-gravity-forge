-- Fix marketplace item prices that were reset to 0
-- These prices come from the blockchain V1 Marketplace contract

-- Token #31 in TESR collection - 10000 G
UPDATE marketplace_items 
SET 
  price = 10000,
  seller_wallet_address = '0xa02549cd0b2ed268dab4b1d8e98bb6f4a076262b',
  marketplace_contract = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'
WHERE contract_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b' 
  AND token_id = 31 
  AND is_active = true;

-- Token #39 in TESR collection - 10000 G
UPDATE marketplace_items 
SET 
  price = 10000,
  seller_wallet_address = '0xa82eb7116e2b3117be7ef111fe8e71197fda2fc7',
  marketplace_contract = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'
WHERE contract_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b' 
  AND token_id = 39 
  AND is_active = true;

-- Token #67 in TESR collection - 150 G
UPDATE marketplace_items 
SET 
  price = 150,
  seller_wallet_address = '0x63937035d1b28c01122ba4a8be68efb8e78c8ece',
  marketplace_contract = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'
WHERE contract_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b' 
  AND token_id = 67 
  AND is_active = true;

-- Token #3 in TESR collection - 1000 G
UPDATE marketplace_items 
SET 
  price = 1000,
  seller_wallet_address = '0xb38d03ec41c4381aa8df782903901ef1146dada7',
  marketplace_contract = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'
WHERE contract_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b' 
  AND token_id = 3 
  AND is_active = true;

-- Token #1 in TESR collection - 2000 G
UPDATE marketplace_items 
SET 
  price = 2000,
  seller_wallet_address = '0x1e57cf8199d36ce05432cd487557b764693b9c8c',
  marketplace_contract = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'
WHERE contract_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b' 
  AND token_id = 1 
  AND is_active = true;

-- Token #84 in TESR collection - 2000 G
UPDATE marketplace_items 
SET 
  price = 2000,
  seller_wallet_address = '0x329811d7af5db196ad5bc6a826e7508da5e287f5',
  marketplace_contract = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'
WHERE contract_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b' 
  AND token_id = 84 
  AND is_active = true;

-- Token #22 in TESR collection - 600 G
UPDATE marketplace_items 
SET 
  price = 600,
  seller_wallet_address = '0x0681294fe1d527dde290f065f249649f39d9d719',
  marketplace_contract = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'
WHERE contract_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b' 
  AND token_id = 22 
  AND is_active = true;

-- Token #4 in TESR collection - 1200 G
UPDATE marketplace_items 
SET 
  price = 1200,
  seller_wallet_address = '0xb38d03ec41c4381aa8df782903901ef1146dada7',
  marketplace_contract = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'
WHERE contract_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b' 
  AND token_id = 4 
  AND is_active = true;

-- Token #1 in collection 0x529e680e (no listing found on blockchain - deactivate it)
UPDATE marketplace_items 
SET is_active = false
WHERE contract_address = '0x529e680ed9042765d1d3b306934193b7c6e8a924' 
  AND token_id = 1 
  AND is_active = true
  AND price = 0;
