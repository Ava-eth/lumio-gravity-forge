import { createPublicClient, http, parseAbiItem, Address } from 'viem';
import { defineChain } from 'viem';
import { supabase } from '@/integrations/supabase/client';

// Define Gravity Chain
const gravityChain = defineChain({
  id: 1625,
  name: 'Gravity Alpha Mainnet',
  nativeCurrency: { name: 'Gravity', symbol: 'G', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.gravity.xyz'] },
  },
  blockExplorers: {
    default: { name: 'Gravity Explorer', url: 'https://explorer.gravity.xyz' },
  },
});

// ERC721 Transfer event signature
const ERC721_TRANSFER_EVENT = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)');

// ERC1155 TransferSingle event signature
const ERC1155_TRANSFER_SINGLE_EVENT = parseAbiItem('event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value)');

// ERC1155 TransferBatch event signature
const ERC1155_TRANSFER_BATCH_EVENT = parseAbiItem('event TransferBatch(address indexed operator, address indexed from, address indexed to, uint256[] ids, uint256[] values)');

const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http(),
});

export interface NFTContract {
  address: Address;
  tokenIds: Set<bigint>;
  standard: 'ERC721' | 'ERC1155';
  balances?: Map<bigint, bigint>; // For ERC1155
}

/**
 * Save discovered collection to database
 */
async function saveCollectionToDatabase(
  contractAddress: Address,
  standard: 'ERC721' | 'ERC1155',
  name?: string,
  symbol?: string
) {
  try {
    const { error } = await supabase
      .from('public_contracts')
      .upsert({
        contract_address: contractAddress.toLowerCase(),
        contract_type: standard,
        contract_name: name || 'Unknown Collection',
        contract_symbol: symbol || '',
        last_synced_at: new Date().toISOString(),
      }, {
        onConflict: 'contract_address',
        ignoreDuplicates: false
      });
    
    if (error) {
      console.warn(`Failed to save collection ${contractAddress}:`, error);
    } else {
      console.log(`✅ Saved collection ${contractAddress} to database`);
    }
  } catch (err) {
    console.warn(`Error saving collection ${contractAddress}:`, err);
  }
}

/**
 * Discover NFTs owned by an address by scanning Transfer events
 * This approach is blockchain-native and doesn't require hardcoded contracts
 */
export async function discoverNFTsByEvents(
  walletAddress: Address,
  options: {
    fromBlock?: bigint;
    toBlock?: bigint;
    blocksPerScan?: bigint;
    onProgress?: (current: number, total: number) => void;
  } = {}
): Promise<Map<Address, NFTContract>> {
  const nftContracts = new Map<Address, NFTContract>();
  
  try {
    const latestBlock = await publicClient.getBlockNumber();
    const fromBlock = options.fromBlock || latestBlock - 100000n; // Last ~100k blocks (increased range)
    const toBlock = options.toBlock || latestBlock;
    const blocksPerScan = options.blocksPerScan || 5000n; // Scan in chunks to avoid rate limits
    
    let currentBlock = fromBlock;
    const totalBlocks = Number(toBlock - fromBlock);
    
    console.log(`🔍 Scanning blocks ${fromBlock} to ${toBlock} (${totalBlocks} blocks)`);
    
    while (currentBlock <= toBlock) {
      const endBlock = currentBlock + blocksPerScan > toBlock ? toBlock : currentBlock + blocksPerScan;
      
      // Report progress
      if (options.onProgress) {
        const progress = Number(currentBlock - fromBlock);
        options.onProgress(progress, totalBlocks);
      }
      
      // Scan for ERC721 transfers TO this wallet
      const erc721Logs = await publicClient.getLogs({
        event: ERC721_TRANSFER_EVENT,
        args: {
          to: walletAddress,
        },
        fromBlock: currentBlock,
        toBlock: endBlock,
      });
      
      console.log(`  📦 Found ${erc721Logs.length} ERC721 transfers in blocks ${currentBlock}-${endBlock}`);
      
      // Process ERC721 transfers
      for (const log of erc721Logs) {
        if (!log.address || !log.args.tokenId) continue;
        
        const contractAddress = log.address.toLowerCase() as Address;
        
        if (!nftContracts.has(contractAddress)) {
          nftContracts.set(contractAddress, {
            address: contractAddress,
            tokenIds: new Set(),
            standard: 'ERC721',
          });
        }
        
        nftContracts.get(contractAddress)!.tokenIds.add(log.args.tokenId);
      }
      
      // Scan for ERC1155 TransferSingle events TO this wallet
      const erc1155SingleLogs = await publicClient.getLogs({
        event: ERC1155_TRANSFER_SINGLE_EVENT,
        args: {
          to: walletAddress,
        },
        fromBlock: currentBlock,
        toBlock: endBlock,
      });
      
      console.log(`  📦 Found ${erc1155SingleLogs.length} ERC1155 transfers in blocks ${currentBlock}-${endBlock}`);
      
      // Process ERC1155 single transfers
      for (const log of erc1155SingleLogs) {
        if (!log.address || !log.args.id) continue;
        
        const contractAddress = log.address.toLowerCase() as Address;
        
        if (!nftContracts.has(contractAddress)) {
          nftContracts.set(contractAddress, {
            address: contractAddress,
            tokenIds: new Set(),
            standard: 'ERC1155',
            balances: new Map(),
          });
        }
        
        const contract = nftContracts.get(contractAddress)!;
        contract.tokenIds.add(log.args.id);
        
        // Track balance for ERC1155
        if (contract.balances && log.args.value) {
          const currentBalance = contract.balances.get(log.args.id) || 0n;
          contract.balances.set(log.args.id, currentBalance + log.args.value);
        }
      }
      
      currentBlock = endBlock + 1n;
    }
    
    console.log(`✅ Discovery complete! Found ${nftContracts.size} potential NFT contracts`);
    console.log(`   Contracts:`, Array.from(nftContracts.keys()));
    
    // Save discovered collections to database and get their names
    for (const [address, contract] of nftContracts) {
      try {
        const name = await getCollectionName(address);
        const symbol = await getCollectionSymbol(address);
        await saveCollectionToDatabase(address, contract.standard, name, symbol);
      } catch (err) {
        console.warn(`Failed to fetch collection info for ${address}:`, err);
      }
    }
    
    // Now verify ownership by checking current balance for each token
    const verifiedContracts = new Map<Address, NFTContract>();
    
    for (const [address, contract] of nftContracts) {
      const ownedTokenIds = new Set<bigint>();
      const balances = new Map<bigint, bigint>();
      
      for (const tokenId of contract.tokenIds) {
        try {
          if (contract.standard === 'ERC721') {
            // Check ERC721 ownership
            const owner = await publicClient.readContract({
              address,
              abi: [{
                inputs: [{ name: 'tokenId', type: 'uint256' }],
                name: 'ownerOf',
                outputs: [{ name: '', type: 'address' }],
                stateMutability: 'view',
                type: 'function',
              }] as const,
              functionName: 'ownerOf',
              args: [tokenId],
            } as any) as `0x${string}`;
            
            if (owner.toLowerCase() === walletAddress.toLowerCase()) {
              ownedTokenIds.add(tokenId);
            }
          } else {
            // Check ERC1155 balance
            const balance = await publicClient.readContract({
              address,
              abi: [{
                inputs: [
                  { name: 'account', type: 'address' },
                  { name: 'id', type: 'uint256' },
                ],
                name: 'balanceOf',
                outputs: [{ name: '', type: 'uint256' }],
                stateMutability: 'view',
                type: 'function',
              }] as const,
              functionName: 'balanceOf',
              args: [walletAddress, tokenId],
            } as any) as bigint;
            
            if (balance > 0n) {
              ownedTokenIds.add(tokenId);
              balances.set(tokenId, balance);
            }
          }
        } catch (error) {
          // Token might not exist anymore or contract doesn't support standard interface
          console.warn(`Failed to verify token ${tokenId} on ${address}:`, error);
        }
      }
      
      if (ownedTokenIds.size > 0) {
        verifiedContracts.set(address, {
          address,
          tokenIds: ownedTokenIds,
          standard: contract.standard,
          balances: contract.standard === 'ERC1155' ? balances : undefined,
        });
      }
    }
    
    return verifiedContracts;
  } catch (error) {
    console.error('Error discovering NFTs:', error);
    throw error;
  }
}

/**
 * Fetch NFT metadata from contract
 */
export async function fetchNFTMetadata(
  contractAddress: Address,
  tokenId: bigint
): Promise<{
  name: string;
  image: string;
  description?: string;
  attributes?: any[];
}> {
  try {
    // Try to get tokenURI
    const tokenURI = await publicClient.readContract({
      address: contractAddress,
      abi: [{
        inputs: [{ name: 'tokenId', type: 'uint256' }],
        name: 'uri',
        outputs: [{ name: '', type: 'string' }],
        stateMutability: 'view',
        type: 'function',
      }] as const,
      functionName: 'uri',
      args: [tokenId],
    } as any) as string;
    
    // Fetch metadata from URI
    let metadataURI = tokenURI;
    
    // Handle IPFS URIs
    if (metadataURI.startsWith('ipfs://')) {
      metadataURI = metadataURI.replace('ipfs://', 'https://ipfs.io/ipfs/');
    }
    
    // Replace {id} placeholder for ERC1155
    metadataURI = metadataURI.replace('{id}', tokenId.toString().padStart(64, '0'));
    
    const response = await fetch(metadataURI);
    const metadata = await response.json();
    
    // Handle IPFS image URIs
    if (metadata.image?.startsWith('ipfs://')) {
      metadata.image = metadata.image.replace('ipfs://', 'https://ipfs.io/ipfs/');
    }
    
    return {
      name: metadata.name || `Token #${tokenId}`,
      image: metadata.image || '',
      description: metadata.description,
      attributes: metadata.attributes,
    };
  } catch (error) {
    // Fallback if metadata fetch fails
    return {
      name: `Token #${tokenId}`,
      image: '',
    };
  }
}

/**
 * Get collection name from contract
 */
export async function getCollectionName(contractAddress: Address): Promise<string> {
  try {
    const name = await publicClient.readContract({
      address: contractAddress,
      abi: [{
        inputs: [],
        name: 'name',
        outputs: [{ name: '', type: 'string' }],
        stateMutability: 'view',
        type: 'function',
      }] as const,
      functionName: 'name',
    } as any) as string;
    
    return name;
  } catch (error) {
    return 'Unknown Collection';
  }
}

/**
 * Get collection symbol from contract
 */
export async function getCollectionSymbol(contractAddress: Address): Promise<string> {
  try {
    const symbol = await publicClient.readContract({
      address: contractAddress,
      abi: [{
        inputs: [],
        name: 'symbol',
        outputs: [{ name: '', type: 'string' }],
        stateMutability: 'view',
        type: 'function',
      }] as const,
      functionName: 'symbol',
    } as any) as string;
    
    return symbol;
  } catch (error) {
    return '';
  }
}
