/**
 * Check specific transaction
 */

import { createPublicClient, http, formatEther } from 'viem';

const TX_HASH = '0x5edfac2747cd21d4b7675a68960e0eae5cafd4553a8ed97514ff88e4779e9591';

const gravityChain = {
  id: 1625,
  name: 'Gravity',
  nativeCurrency: { decimals: 18, name: 'G', symbol: 'G' },
  rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } },
};

const client = createPublicClient({
  chain: gravityChain,
  transport: http('https://rpc.gravity.xyz'),
});

async function main() {
  console.log('=== Checking Transaction ===\n');
  console.log(`Tx Hash: ${TX_HASH}\n`);

  try {
    const tx = await client.getTransaction({ hash: TX_HASH });
    console.log('Transaction found!');
    console.log(`From: ${tx.from}`);
    console.log(`To: ${tx.to}`);
    console.log(`Value: ${formatEther(tx.value)} G`);
    console.log(`Block: ${tx.blockNumber}`);
    console.log(`Input data: ${tx.input.slice(0, 100)}...`);

    const receipt = await client.getTransactionReceipt({ hash: TX_HASH });
    console.log(`\nReceipt Status: ${receipt.status}`);
    console.log(`Logs: ${receipt.logs.length}`);
    
    if (receipt.logs.length > 0) {
      console.log('\nEvent logs:');
      receipt.logs.forEach((log, i) => {
        console.log(`  Log ${i}: ${log.address}`);
        console.log(`    Topics: ${log.topics.length}`);
        console.log(`    Topic0: ${log.topics[0]?.slice(0, 20)}...`);
      });
    }
  } catch (e) {
    console.log('Transaction not found or error:', e.message);
  }
}

main().catch(console.error);
