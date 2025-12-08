import { createPublicClient, http, parseAbi } from 'viem';

const client = createPublicClient({
  chain: { id: 1625, name: 'Gravity', nativeCurrency: { name: 'G', symbol: 'G', decimals: 18 }, rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } } },
  transport: http('https://rpc.gravity.xyz'),
});

const V2_FACTORY = '0xBB2ae18a5c1321B2952e8b0d80f927b9B5a67926';

async function check() {
  console.log('Checking V2 Factory:', V2_FACTORY);
  
  // Check if contract exists
  const code = await client.getCode({ address: V2_FACTORY });
  console.log('Contract code exists:', code && code.length > 2);
  
  // Check fees
  const abi = parseAbi([
    'function deploymentFee() view returns (uint256)',
    'function collectionFee() view returns (uint256)',
    'function treasury() view returns (address)',
    'function owner() view returns (address)',
  ]);
  
  try {
    const [deploymentFee, collectionFee, treasury, owner] = await Promise.all([
      client.readContract({ address: V2_FACTORY, abi, functionName: 'deploymentFee' }),
      client.readContract({ address: V2_FACTORY, abi, functionName: 'collectionFee' }),
      client.readContract({ address: V2_FACTORY, abi, functionName: 'treasury' }),
      client.readContract({ address: V2_FACTORY, abi, functionName: 'owner' }),
    ]);
    
    console.log('Deployment Fee:', deploymentFee.toString(), 'wei (', Number(deploymentFee) / 1e18, 'G)');
    console.log('Collection Fee:', collectionFee.toString(), 'wei (', Number(collectionFee) / 1e18, 'G)');
    console.log('Treasury:', treasury);
    console.log('Owner:', owner);
  } catch (e) {
    console.error('Error reading contract:', e.message);
  }
}

check();
