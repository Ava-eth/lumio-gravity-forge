SELECT 
  contract_address,
  name,
  is_public,
  created_at
FROM user_contracts
WHERE LOWER(name) LIKE '%shard%awakening%'
ORDER BY created_at DESC
LIMIT 5;
