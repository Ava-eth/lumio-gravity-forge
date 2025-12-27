-- Clear wrongly backfilled mint activities for collection 0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de
-- These were inserted with current owner_address instead of original minter
-- Will be re-inserted with correct minter data from blockchain Transfer events

DELETE FROM activities 
WHERE activity_type = 'mint'
AND collection_address = '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de';
