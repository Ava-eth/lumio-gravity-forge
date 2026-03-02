-- Grant 120 LUMI to admin wallet
-- Wallet: 0xb38d03Ec41c4381aA8dF782903901ef1146dAda7

INSERT INTO ai_user_stats (wallet_address, lumi_balance, total_prompts, last_active)
VALUES (
  '0xb38d03ec41c4381aa8df782903901ef1146dada7',
  120,
  0,
  NOW()
)
ON CONFLICT (wallet_address) DO UPDATE
SET lumi_balance = ai_user_stats.lumi_balance + 120;
