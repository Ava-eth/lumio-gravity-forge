import { createPublicClient, http, parseAbi } from 'viem';

const client = createPublicClient({
  chain: { id: 1625, name: 'Gravity', nativeCurrency: { name: 'G', symbol: 'G', decimals: 18 }, rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } } },
  transport: http('https://rpc.gravity.xyz'),
});

const COLLECTION = '0xe869068f5eBF5796A98A22007F1a0786e015734C';

const abi = parseAbi([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function maxSupply() view returns (uint256)',
  'function mintPrice() view returns (uint256)',
  'function owner() view returns (address)',
]);

async function check() {
  const [name, symbol, maxSupply, mintPrice, owner] = await Promise.all([
    client.readContract({ address: COLLECTION, abi, functionName: 'name' }),
    client.readContract({ address: COLLECTION, abi, functionName: 'symbol' }),
    client.readContract({ address: COLLECTION, abi, functionName: 'maxSupply' }),
    client.readContract({ address: COLLECTION, abi, functionName: 'mintPrice' }),
    client.readContract({ address: COLLECTION, abi, functionName: 'owner' }),
  ]);

  console.log('=== On-Chain Data ===');
  console.log('Name:', name);
  console.log('Symbol:', symbol);
  console.log('Max Supply:', maxSupply.toString());
  console.log('Mint Price:', mintPrice.toString());
  console.log('Owner:', owner);
}

check();
