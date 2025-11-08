import { createPublicClient, http, parseAbiItem } from 'viem';
import { gravity } from 'viem/chains';

const publicClient = createPublicClient({
  chain: gravity,
  transport: http('https://rpc.gravity.xyz')
});

const ERC721_INTERFACE = [
  {
    inputs: [],
    name: "name",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "symbol",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "totalSupply",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  }
];

const contractAddress = '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0';

async function checkContract() {
  try {
    console.log('Checking contract:', contractAddress);
    
    // Try to get contract name
    try {
      const name = await publicClient.readContract({
        address: contractAddress,
        abi: ERC721_INTERFACE,
        functionName: 'name',
      });
      console.log('Name:', name);
    } catch (e) {
      console.log('Failed to get name:', e.shortMessage || e.message);
    }

    // Try to get symbol
    try {
      const symbol = await publicClient.readContract({
        address: contractAddress,
        abi: ERC721_INTERFACE,
        functionName: 'symbol',
      });
      console.log('Symbol:', symbol);
    } catch (e) {
      console.log('Failed to get symbol:', e.shortMessage || e.message);
    }

    // Try to get total supply
    try {
      const totalSupply = await publicClient.readContract({
        address: contractAddress,
        abi: ERC721_INTERFACE,
        functionName: 'totalSupply',
      });
      console.log('Total Supply:', totalSupply.toString());
    } catch (e) {
      console.log('Failed to get totalSupply:', e.shortMessage || e.message);
    }

    // Check recent Transfer events
    console.log('\nChecking Transfer events...');
    const currentBlock = await publicClient.getBlockNumber();
    console.log('Current block:', currentBlock.toString());
    
    const transferEvent = parseAbiItem(
      'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'
    );
    
    const logs = await publicClient.getLogs({
      address: contractAddress,
      event: transferEvent,
      fromBlock: currentBlock - 100000n,
      toBlock: currentBlock,
    });
    
    console.log('Found', logs.length, 'Transfer events in last 100k blocks');
    if (logs.length > 0) {
      console.log('Sample events:');
      logs.slice(0, 5).forEach((log, i) => {
        console.log(`  ${i+1}. Block: ${log.blockNumber}, From: ${log.args.from}, To: ${log.args.to}, TokenId: ${log.args.tokenId}`);
      });
    }
    
  } catch (error) {
    console.error('Error:', error.shortMessage || error.message);
  }
}

checkContract();
