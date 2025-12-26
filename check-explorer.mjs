/**
 * Check Fugly #86 via Gravity Explorer API
 */

const FUGLY_COLLECTION = '0x34018c5538c148166d106fd702526cd255081480';
const TOKEN_ID = 86;

async function main() {
  console.log('=== Checking Fugly #86 via Gravity Explorer ===\n');

  // Get NFT info
  const nftUrl = `https://explorer.gravity.xyz/api/v2/tokens/${FUGLY_COLLECTION}/instances/${TOKEN_ID}`;
  console.log(`Fetching: ${nftUrl}\n`);
  
  const nftRes = await fetch(nftUrl);
  const nftData = await nftRes.json();
  
  console.log('NFT Data:');
  console.log(`  Owner: ${nftData.owner?.hash || 'Unknown'}`);
  console.log(`  Name: ${nftData.metadata?.name || 'Unknown'}`);
  console.log('');

  // Get transaction history for this NFT
  const txUrl = `https://explorer.gravity.xyz/api/v2/tokens/${FUGLY_COLLECTION}/instances/${TOKEN_ID}/transfers`;
  console.log(`Fetching transfers: ${txUrl}\n`);
  
  const txRes = await fetch(txUrl);
  const txData = await txRes.json();
  
  console.log(`Found ${txData.items?.length || 0} transfers\n`);
  
  txData.items?.slice(0, 5).forEach(tx => {
    console.log(`${tx.type}: ${tx.from?.hash?.slice(0,10)}... → ${tx.to?.hash?.slice(0,10)}...`);
    console.log(`  Block: ${tx.block_number}, Tx: ${tx.transaction_hash?.slice(0,20)}...`);
  });
}

main().catch(console.error);
