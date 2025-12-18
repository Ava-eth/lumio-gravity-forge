import { createPublicClient, http, formatEther } from 'viem';

const gravityChain = {
  id: 1625,
  name: 'Gravity',
  network: 'gravity',
  nativeCurrency: { name: 'Gravity', symbol: 'G', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.gravity.xyz'] },
    public: { http: ['https://rpc.gravity.xyz'] },
  },
};

const FACTORY_ADDRESS = '0xBB2ae18a5c1321B2952e8b0d80f927b9B5a67926';

const FACTORY_ABI = [
  {
    inputs: [],
    name: "deploymentFee",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "collectionFee",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "nftFee",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
];

const client = createPublicClient({
  chain: gravityChain,
  transport: http(),
});

async function checkFees() {
  console.log('\n🔍 Checking NFTCollectionFactoryV2 fees...');
  console.log('Factory Address:', FACTORY_ADDRESS);
  console.log('');

  try {
    const deploymentFee = await client.readContract({
      address: FACTORY_ADDRESS,
      abi: FACTORY_ABI,
      functionName: 'deploymentFee',
    });

    const collectionFee = await client.readContract({
      address: FACTORY_ADDRESS,
      abi: FACTORY_ABI,
      functionName: 'collectionFee',
    });

    const nftFee = await client.readContract({
      address: FACTORY_ADDRESS,
      abi: FACTORY_ABI,
      functionName: 'nftFee',
    });

    const totalFee = deploymentFee + collectionFee;

    console.log('📊 Current Fees:');
    console.log('├─ Deployment Fee:', formatEther(deploymentFee), 'G');
    console.log('├─ Collection Fee:', formatEther(collectionFee), 'G');
    console.log('├─ NFT Mint Fee:', formatEther(nftFee), 'G');
    console.log('└─ TOTAL (Deploy):', formatEther(totalFee), 'G');
    console.log('');
    console.log('💡 Total deployment cost:', formatEther(totalFee), 'G');
    console.log('   (This is what users pay to deploy a collection)');
    console.log('');
  } catch (error) {
    console.error('❌ Error reading fees:', error.message);
  }
}

checkFees();
