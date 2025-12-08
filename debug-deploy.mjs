import { createPublicClient, http, parseEther, encodeFunctionData, parseAbi } from 'viem';

const client = createPublicClient({
  chain: { id: 1625, name: 'Gravity', nativeCurrency: { name: 'G', symbol: 'G', decimals: 18 }, rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } } },
  transport: http('https://rpc.gravity.xyz'),
});

const V2_FACTORY = '0xBB2ae18a5c1321B2952e8b0d80f927b9B5a67926';
const USER_WALLET = '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7';

const abi = parseAbi([
  'function createCollection(string name, string symbol, string baseURI, uint256 royaltyFee, address royaltyRecipient, uint256 mintPrice, uint256 maxSupply) payable returns (address)',
]);

async function simulate() {
  console.log('Simulating createCollection...');
  console.log('Factory:', V2_FACTORY);
  console.log('User:', USER_WALLET);
  console.log('Value: 1500 G');
  
  try {
    const result = await client.simulateContract({
      address: V2_FACTORY,
      abi,
      functionName: 'createCollection',
      args: [
        'f',                    // name
        'F',                    // symbol
        'ipfs://',              // baseURI
        BigInt(500),            // royaltyFee (5%)
        USER_WALLET,            // royaltyRecipient
        parseEther('0'),        // mintPrice (free mint?)
        BigInt(100),            // maxSupply (guess)
      ],
      value: parseEther('1500'),
      account: USER_WALLET,
    });
    
    console.log('✅ Simulation SUCCESS!');
    console.log('Result:', result);
  } catch (error) {
    console.error('❌ Simulation FAILED!');
    console.error('Error:', error.message);
    
    // Try to extract revert reason
    if (error.cause) {
      console.error('Cause:', error.cause);
    }
    if (error.shortMessage) {
      console.error('Short message:', error.shortMessage);
    }
  }
}

simulate();
