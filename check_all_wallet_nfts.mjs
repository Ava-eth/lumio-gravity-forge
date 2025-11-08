import { createPublicClient, http, parseAbiItem } from 'viem';
import { gravity } from 'viem/chains';

const publicClient = createPublicClient({
  chain: gravity,
  transport: http('https://rpc.gravity.xyz')
});

const walletAddress = process.argv[2];

if (!walletAddress) {
  console.log('Usage: node check_all_wallet_nfts.mjs <WALLET_ADDRESS>');
  process.exit(1);
}

const ERC721_TRANSFER_EVENT = parseAbiItem(
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'
);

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
  },
  {
    inputs: [],
    name: "name",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
];

async function checkAllNFTs() {
  try {
    console.log('Wallet:', walletAddress);
    console.log('');
    
    const currentBlock = await publicClient.getBlockNumber();
    console.log('Current block:', currentBlock.toString());
    console.log('');
    
    console.log('Scanning for ALL ERC721 Transfer events to your wallet...');
    console.log('This may take a moment...');
    
    let fromBlock = 0n;
    let transfers = [];
    
    try {
      transfers = await publicClient.getLogs({
        event: ERC721_TRANSFER_EVENT,
        args: { to: walletAddress },
        fromBlock: fromBlock,
        toBlock: currentBlock,
      });
      console.log('✓ Scanned from block 0');
    } catch (err) {
      console.log('⚠ Full scan failed, trying smaller range...');
      fromBlock = currentBlock > 5000000n ? currentBlock - 5000000n : 0n;
      transfers = await publicClient.getLogs({
        event: ERC721_TRANSFER_EVENT,
        args: { to: walletAddress },
        fromBlock,
        toBlock: currentBlock,
      });
      console.log(`✓ Scanned from block ${fromBlock.toString()}`);
    }
    
    console.log('');
    console.log(`Found ${transfers.length} Transfer events to your wallet`);
    console.log('');
    
    if (transfers.length === 0) {
      console.log('No NFT transfers found.');
      return;
    }
    
    // Group by contract
    const contractMap = new Map();
    
    for (const log of transfers) {
      if (!log.args || !log.args.tokenId || !log.address) continue;
      
      const contract = log.address.toLowerCase();
      const tokenId = log.args.tokenId?.toString() || 'unknown';
      
      if (!contractMap.has(contract)) {
        contractMap.set(contract, []);
      }
      contractMap.get(contract).push({ tokenId, blockNumber: log.blockNumber?.toString() || 'unknown' });
    }
    
    console.log(`Found NFTs from ${contractMap.size} different contracts:`);
    console.log('');
    
    // Check each contract
    let contractNum = 0;
    for (const [contract, tokens] of contractMap) {
      contractNum++;
      console.log(`[${contractNum}/${contractMap.size}] Contract: ${contract}`);
      
      let contractName = 'Unknown';
      try {
        contractName = await publicClient.readContract({
          address: contract,
          abi: ERC721_ABI,
          functionName: 'name',
        });
      } catch (e) {
        // Ignore
      }
      
      console.log(`     Name: ${contractName}`);
      console.log(`     Detected ${tokens.length} token(s) received`);
      
      // Verify current ownership for first few tokens
      let checkedCount = 0;
      let ownedCount = 0;
      const ownedTokens = [];
      
      for (const token of tokens.slice(0, 5)) { // Check first 5 to save time
        try {
          const owner = await publicClient.readContract({
            address: contract,
            abi: ERC721_ABI,
            functionName: 'ownerOf',
            args: [BigInt(token.tokenId)],
          });
          
          checkedCount++;
          if (owner.toLowerCase() === walletAddress.toLowerCase()) {
            ownedCount++;
            ownedTokens.push(token.tokenId);
          }
        } catch (e) {
          // Token might be burned or contract doesn't support ownerOf
        }
      }
      
      console.log(`     Currently own: ~${ownedCount} of ${checkedCount} checked`);
      if (ownedTokens.length > 0) {
        console.log(`     Sample Token IDs: ${ownedTokens.join(', ')}`);
      }
      console.log('');
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkAllNFTs();
