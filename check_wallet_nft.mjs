import { createPublicClient, http, parseAbiItem } from 'viem';
import { gravity } from 'viem/chains';

const publicClient = createPublicClient({
  chain: gravity,
  transport: http('https://rpc.gravity.xyz')
});

const contractAddress = '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0';

// Add your wallet address here
const walletAddress = process.argv[2];

if (!walletAddress) {
  console.log('Usage: node check_wallet_nft.mjs <YOUR_WALLET_ADDRESS>');
  process.exit(1);
}

const ERC721_ABI = [
  {
    inputs: [{ name: "owner", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "ownerOf",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  }
];

async function checkWalletNFTs() {
  try {
    console.log('Contract:', contractAddress);
    console.log('Wallet:', walletAddress);
    console.log('');
    
    // Check balance
    const balance = await publicClient.readContract({
      address: contractAddress,
      abi: ERC721_ABI,
      functionName: 'balanceOf',
      args: [walletAddress],
    });
    
    console.log('NFT Balance:', balance.toString());
    
    if (balance > 0n) {
      console.log('\nYou own', balance.toString(), 'NFT(s) from this collection!');
      console.log('\nNow checking Transfer events to find your token IDs...');
      
      const currentBlock = await publicClient.getBlockNumber();
      console.log('Current block:', currentBlock.toString());
      
      // Check larger range - go back 1M blocks
      const fromBlock = currentBlock - 1000000n > 0n ? currentBlock - 1000000n : 0n;
      
      const transferEvent = parseAbiItem(
        'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'
      );
      
      console.log(`Scanning from block ${fromBlock.toString()} to ${currentBlock.toString()}...`);
      
      const logs = await publicClient.getLogs({
        address: contractAddress,
        event: transferEvent,
        args: { to: walletAddress },
        fromBlock,
        toBlock: currentBlock,
      });
      
      console.log('Found', logs.length, 'Transfer TO your address');
      
      if (logs.length > 0) {
        console.log('\nYour Token IDs:');
        logs.forEach((log, i) => {
          console.log(`  ${i+1}. TokenId: ${log.args.tokenId}, Block: ${log.blockNumber}`);
        });
      }
    } else {
      console.log('\nYou do not own any NFTs from this collection.');
    }
    
  } catch (error) {
    console.error('Error:', error.shortMessage || error.message);
    console.error(error);
  }
}

checkWalletNFTs();
