import { createPublicClient, http, parseAbiItem } from 'viem';
import { gravity } from 'viem/chains';

const publicClient = createPublicClient({
  chain: gravity,
  transport: http('https://rpc.gravity.xyz')
});

const galxeContract = '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0';
const walletAddress = '0xb38d03ec41c4381aa8df782903901ef1146dada7';

const ERC721_TRANSFER_EVENT = parseAbiItem(
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'
);

async function findTransferBlock() {
  try {
    const currentBlock = await publicClient.getBlockNumber();
    console.log('Current block:', currentBlock.toString());
    console.log('');
    
    // Try progressively older ranges
    const ranges = [
      { from: currentBlock - 10000000n, name: '10M blocks' },
      { from: currentBlock - 20000000n, name: '20M blocks' },
      { from: currentBlock - 50000000n, name: '50M blocks' },
      { from: 0n, name: 'Genesis (block 0)' },
    ];
    
    for (const range of ranges) {
      if (range.from < 0n) continue;
      
      console.log(`Trying range: ${range.name} (from block ${range.from.toString()})...`);
      
      try {
        const logs = await publicClient.getLogs({
          address: galxeContract,
          event: ERC721_TRANSFER_EVENT,
          args: { to: walletAddress },
          fromBlock: range.from,
          toBlock: currentBlock,
        });
        
        if (logs.length > 0) {
          console.log(`✓ SUCCESS! Found ${logs.length} transfers in this range`);
          console.log('');
          console.log('First transfer:');
          console.log('  Block:', logs[0].blockNumber?.toString());
          console.log('  TokenId:', logs[0].args.tokenId?.toString());
          console.log('  Tx:', logs[0].transactionHash);
          return;
        } else {
          console.log(`  No transfers found in this range`);
        }
      } catch (err) {
        console.log(`  Error: ${err.shortMessage || err.message}`);
      }
      console.log('');
    }
    
    console.log('Could not find any transfers. The NFTs may have been received before the scannable range.');
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

findTransferBlock();
