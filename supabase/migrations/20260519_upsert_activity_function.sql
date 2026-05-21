-- Reusable upsert function for `activities` table.
-- Usage examples:
-- 1) Minimal (will INSERT since no matching row exists):
-- SELECT public.upsert_activity('0xcb9e5df85efeedb04c087686492a9fa54db6c071', '22');

-- 2) Full example (UPDATE if matching row found otherwise INSERT):
-- SELECT public.upsert_activity(
--   '0xcb9e5df85efeedb04c087686492a9fa54db6c071', -- collection_address
--   '22',                                         -- token_id
--   'mint',                                       -- activity_type
--   '0x7B7A7C4A254CAD190Eb6bD11A536cA0C6Ba81729', -- from_address
--   NULL,                                         -- to_address
--   '0x8479d5bbbb4b5704fcc703ea549ecae8ebb6f06ac3be74e9de13d1766033f667', -- transaction_hash
--   'New NFT has been minted',                    -- message
--   'NFT Minted'                                  -- title
-- );

CREATE OR REPLACE FUNCTION public.upsert_activity(
  p_collection_address text,
  p_token_id text,
  p_activity_type text DEFAULT 'mint',
  p_from_address text DEFAULT NULL,
  p_to_address text DEFAULT NULL,
  p_transaction_hash text DEFAULT NULL,
  p_message text DEFAULT NULL,
  p_title text DEFAULT NULL,
  p_created_at timestamptz DEFAULT now(),
  p_is_read boolean DEFAULT true
) RETURNS void AS $$
BEGIN
  -- Try to update an existing matching row. Matching logic:
  -- - same collection_address, token_id and activity_type
  -- - if a transaction hash is provided, match that hash; otherwise match any row without a transaction hash
  UPDATE activities
  SET
    from_address = COALESCE(p_from_address, from_address),
    to_address = COALESCE(p_to_address, to_address),
    transaction_hash = COALESCE(p_transaction_hash, transaction_hash),
    message = COALESCE(p_message, message),
    title = COALESCE(p_title, title),
    created_at = p_created_at,
    is_read = p_is_read
  WHERE collection_address = p_collection_address
    AND token_id = p_token_id
    AND activity_type = p_activity_type
    AND (
      (p_transaction_hash IS NOT NULL AND transaction_hash = p_transaction_hash)
      OR (p_transaction_hash IS NULL AND transaction_hash IS NULL)
      OR (p_transaction_hash IS NULL AND transaction_hash IS NOT NULL) -- allow updating an existing row that has a tx when caller doesn't supply tx
    );

  IF FOUND THEN
    RETURN;
  END IF;

  -- Insert new row when update didn't find anything.
  INSERT INTO activities(
    collection_address, token_id, activity_type, from_address, to_address,
    transaction_hash, message, title, created_at, is_read
  ) VALUES (
    p_collection_address, p_token_id, p_activity_type, p_from_address, p_to_address,
    p_transaction_hash, COALESCE(p_message, 'NFT activity'), COALESCE(p_title, 'Activity'), p_created_at, p_is_read
  );
END;
$$ LANGUAGE plpgsql;

-- Notes:
-- - This function is intentionally permissive: callers may omit optional fields.
-- - If you need stricter deduplication, create a UNIQUE INDEX and adjust the update/insert logic.
-- - Run this via the Supabase SQL editor or psql connected to your Postgres database.
