-- Update the test project with on-chain data extracted from tx receipt
-- TX: 0x315aec04bafa49df4a4251249cfbc7e136b22fad6dd8bc6caeaba6ceb29ae90a
UPDATE public.launchpad_projects 
SET chain_project_id = 1,
    escrow_address = '0xaecefaa85a3edfaf0a70323f55ed8a8d5adf447f',
    token_address = '0x4bdac5a16fa977eaa1c9e6639b4530a86d038ae4'
WHERE id = '1f53fb3e-c773-4cb0-a8e8-69e9988d6466';
