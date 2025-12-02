import { createPublicClient, http } from 'viem';

const client = createPublicClient({
  chain: { id: 1625, rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } } },
  transport: http('https://rpc.gravity.xyz')
});

const ERC721_ABI = [
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'tokenURI',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [],
    name: 'totalSupply',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function'
  }
];

const contractAddress = '0x74316de712d9db0eb8c2f247ff7689154def6c7b';

console.log('Checking blockchain metadata sync...\n');

// Get total supply
const totalSupply = await client.readContract({
  address: contractAddress,
  abi: ERC721_ABI,
  functionName: 'totalSupply',
  args: []
});

console.log(`Total Supply: ${totalSupply}\n`);

// Check first 5 tokens
console.log('Checking first 5 tokens:\n');

for (let i = 0; i < Math.min(5, Number(totalSupply)); i++) {
  const tokenURI = await client.readContract({
    address: contractAddress,
    abi: ERC721_ABI,
    functionName: 'tokenURI',
    args: [BigInt(i)]
  });
  
  console.log(`Token #${i}:`);
  console.log(`  tokenURI: ${tokenURI}`);
  
  // Fetch metadata from tokenURI
  const response = await fetch(tokenURI);
  if (response.ok) {
    const metadata = await response.json();
    console.log(`  ✅ Metadata fetched: ${metadata.name}`);
    console.log(`  Image: ${metadata.image}`);
  } else {
    console.log(`  ❌ Failed to fetch metadata (${response.status})`);
  }
  console.log('');
}
