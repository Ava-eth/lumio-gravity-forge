import { createPublicClient, http, parseEther, parseAbi } from 'viem';

const client = createPublicClient({
  chain: { id: 1625, name: 'Gravity', nativeCurrency: { name: 'G', symbol: 'G', decimals: 18 }, rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } } },
  transport: http('https://rpc.gravity.xyz'),
});

const V2_FACTORY = '0xBB2ae18a5c1321B2952e8b0d80f927b9B5a67926';
const USER_WALLET = '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7';

// V2 ABI with 8 parameters including _transferable
const abi = parseAbi([
  'function createCollection(string _name, string _symbol, string _baseURI, uint96 _royaltyFee, address _royaltyReceiver, uint256 _mintPrice, uint256 _maxSupply, bool _transferable) payable',
]);

async function simulate() {
  console.log('Simulating V2 createCollection with 8 params...');
  console.log('Factory:', V2_FACTORY);
  console.log('User:', USER_WALLET);
  console.log('Value: 1500 G');
  
  try {
    const result = await client.simulateContract({
      address: V2_FACTORY,
      abi,
      functionName: 'createCollection',
      args: [
        'TestCollection',       // name
        'TEST',                 // symbol
        'ipfs://',              // baseURI
        BigInt(500),            // royaltyFee (5%)
        USER_WALLET,            // royaltyRecipient
        parseEther('0'),        // mintPrice (free mint)
        BigInt(100),            // maxSupply
        true,                   // transferable (NEW - 8th param)
      ],
      value: parseEther('1500'),
      account: USER_WALLET,
    });
    
    console.log('✅ Simulation SUCCESS!');
    console.log('Gas estimate:', result.request.gas?.toString());
  } catch (error) {
    console.error('❌ Simulation FAILED!');
    console.error('Error:', error.message);
    if (error.shortMessage) {
      console.error('Short:', error.shortMessage);
    }
  }
}

simulate();
