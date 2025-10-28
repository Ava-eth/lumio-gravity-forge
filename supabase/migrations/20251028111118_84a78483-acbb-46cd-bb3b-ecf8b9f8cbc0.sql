-- Clear all data from tables for production launch
-- This will remove all test/development data

-- Clear activity tracking data
TRUNCATE TABLE activities RESTART IDENTITY CASCADE;
TRUNCATE TABLE nft_likes RESTART IDENTITY CASCADE;
TRUNCATE TABLE nft_views RESTART IDENTITY CASCADE;
TRUNCATE TABLE collection_views RESTART IDENTITY CASCADE;

-- Clear marketplace data
TRUNCATE TABLE marketplace_bids RESTART IDENTITY CASCADE;
TRUNCATE TABLE marketplace_items RESTART IDENTITY CASCADE;

-- Clear NFT data
TRUNCATE TABLE nft_metadata RESTART IDENTITY CASCADE;
TRUNCATE TABLE nft_sync_status RESTART IDENTITY CASCADE;
TRUNCATE TABLE nft_commissions RESTART IDENTITY CASCADE;
TRUNCATE TABLE nfts RESTART IDENTITY CASCADE;

-- Clear collection data
TRUNCATE TABLE collections RESTART IDENTITY CASCADE;

-- Clear contract data
TRUNCATE TABLE user_contracts RESTART IDENTITY CASCADE;
TRUNCATE TABLE contract_whitelist RESTART IDENTITY CASCADE;
TRUNCATE TABLE external_contracts RESTART IDENTITY CASCADE;

-- Clear user interaction data
TRUNCATE TABLE user_follows RESTART IDENTITY CASCADE;
TRUNCATE TABLE chat_messages RESTART IDENTITY CASCADE;
TRUNCATE TABLE user_messages RESTART IDENTITY CASCADE;

-- Clear commission and financial data
TRUNCATE TABLE commission_withdrawals RESTART IDENTITY CASCADE;

-- Clear content management data
TRUNCATE TABLE upcoming_projects RESTART IDENTITY CASCADE;
TRUNCATE TABLE about_us_content RESTART IDENTITY CASCADE;

-- Clear user data (keep admin_wallets)
TRUNCATE TABLE users RESTART IDENTITY CASCADE;

-- Note: admin_wallets table is preserved to maintain admin access