import { createPublicClient, http } from 'viem';
import { supabase } from '@/integrations/supabase/client';
import { gravityChain, monadChain, baseChain } from '@/config/chains';
import { resolveUrl } from '@/lib/ipfs-resolver';

const ERC721_SYNC_ABI = [
  { inputs: [], name: 'name', outputs: [{ type: 'string' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'tokenCounter', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'totalSupply', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [{ name: 'owner', type: 'address' }], name: 'balanceOf', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [{ name: 'tokenId', type: 'uint256' }], name: 'ownerOf', outputs: [{ type: 'address' }], stateMutability: 'view', type: 'function' },
  { inputs: [{ name: 'tokenId', type: 'uint256' }], name: 'tokenURI', outputs: [{ type: 'string' }], stateMutability: 'view', type: 'function' },
] as const;

const CLIENTS = {
  [gravityChain.id]: createPublicClient({ chain: gravityChain, transport: http(gravityChain.rpcUrls.default.http[0]) }),
  [monadChain.id]: createPublicClient({ chain: monadChain, transport: http(monadChain.rpcUrls.default.http[0]) }),
  [baseChain.id]: createPublicClient({ chain: baseChain, transport: http(baseChain.rpcUrls.default.http[0]) }),
};

type SyncedNFT = {
  collection_address: string;
  token_id: number;
  name: string | null;
  description: string | null;
  image_url: string | null;
  metadata_uri: string | null;
  attributes: unknown;
  owner_address: string;
  chain_id: number;
};

type SyncContract = {
  contract_address: string;
  contract_name: string | null;
  total_minted: number | null;
  chain_id: number | null;
  base_uri: string | null;
  display_image?: string | null;
};

function getClient(chainId: number) {
  return CLIENTS[chainId as keyof typeof CLIENTS] || CLIENTS[gravityChain.id];
}

async function readMintedCount(client: ReturnType<typeof getClient>, collection: `0x${string}`, fallback?: number | null) {
  try {
    return Number(await (client as any).readContract({ address: collection, abi: ERC721_SYNC_ABI, functionName: 'tokenCounter' }));
  } catch {
    try {
      return Number(await (client as any).readContract({ address: collection, abi: ERC721_SYNC_ABI, functionName: 'totalSupply' }));
    } catch {
      return Number(fallback || 0);
    }
  }
}

async function readMetadata(client: ReturnType<typeof getClient>, collection: `0x${string}`, tokenId: number, baseUri?: string | null) {
  let metadataUri: string | null = null;
  try {
    metadataUri = await (client as any).readContract({ address: collection, abi: ERC721_SYNC_ABI, functionName: 'tokenURI', args: [BigInt(tokenId)] }) as string;
  } catch {
    metadataUri = baseUri ? `${baseUri.replace(/\/?$/, '/')}${tokenId}.json` : null;
  }

  const url = resolveUrl(metadataUri);
  if (!url) return { metadataUri, name: null, description: null, image: null, attributes: [] };

  try {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw new Error('metadata unavailable');
    const metadata = await response.json();
    return {
      metadataUri,
      name: metadata.name ?? null,
      description: metadata.description ?? null,
      image: resolveUrl(metadata.image || metadata.image_url),
      attributes: metadata.attributes || [],
    };
  } catch {
    return { metadataUri, name: null, description: null, image: null, attributes: [] };
  }
}

async function syncToken(collectionAddress: string, tokenId: number, owner: string, chainId: number, collectionName?: string | null, baseUri?: string | null, fallbackImage?: string | null): Promise<SyncedNFT> {
  const collection = collectionAddress.toLowerCase();
  const client = getClient(chainId);
  const metadata = await readMetadata(client, collection as `0x${string}`, tokenId, baseUri);
  const row: SyncedNFT = {
    collection_address: collection,
    token_id: tokenId,
    owner_address: owner.toLowerCase(),
    name: metadata.name || `${collectionName || 'NFT'} #${tokenId}`,
    description: metadata.description,
    image_url: metadata.image || fallbackImage || null,
    metadata_uri: metadata.metadataUri,
    attributes: metadata.attributes,
    chain_id: chainId,
  };

  await supabase.from('nft_metadata').upsert({
    ...row,
    last_synced_at: new Date().toISOString(),
  } as any, { onConflict: 'collection_address,token_id' });

  return row;
}

export async function syncCollectionNFTsFromChain(collectionAddress: string, maxTokens = 750): Promise<SyncedNFT[]> {
  const collection = collectionAddress.toLowerCase();
  const { data: contract } = await supabase
    .from('user_contracts')
    .select('contract_address, contract_name, total_minted, chain_id, base_uri, display_image')
    .eq('contract_address', collection)
    .maybeSingle<SyncContract>();

  const chainId = contract?.chain_id || gravityChain.id;
  const client = getClient(chainId);
  const mintedCount = await readMintedCount(client, collection as `0x${string}`, contract?.total_minted);
  const scanCount = Math.min(mintedCount, maxTokens);
  const synced: SyncedNFT[] = [];

  if (contract && mintedCount !== Number(contract.total_minted || 0)) {
    await supabase.from('user_contracts').update({ total_minted: mintedCount }).eq('contract_address', collection);
  }

  for (let tokenId = 0; tokenId < scanCount; tokenId++) {
    try {
      const owner = await (client as any).readContract({ address: collection as `0x${string}`, abi: ERC721_SYNC_ABI, functionName: 'ownerOf', args: [BigInt(tokenId)] }) as string;
      synced.push(await syncToken(collection, tokenId, owner, chainId, contract?.contract_name, contract?.base_uri, contract?.display_image));
    } catch {
      // Token IDs can be sparse; keep scanning until minted count is reached.
    }
  }

  return synced;
}

export async function syncWalletFactoryNFTsFromChain(walletAddress: string, maxTokensPerCollection = 750) {
  const wallet = walletAddress.toLowerCase();
  const { data: contracts } = await supabase
    .from('user_contracts')
    .select('contract_address, contract_name, total_minted, chain_id, base_uri, display_image')
    .order('deployed_at', { ascending: false });

  let syncedCount = 0;
  for (const contract of contracts || []) {
    const collection = contract.contract_address.toLowerCase();
    const chainId = contract.chain_id || gravityChain.id;
    const client = getClient(chainId);

    try {
      const balance = await (client as any).readContract({ address: collection as `0x${string}`, abi: ERC721_SYNC_ABI, functionName: 'balanceOf', args: [wallet as `0x${string}`] }) as bigint;
      if (balance === 0n) continue;

      const mintedCount = await readMintedCount(client, collection as `0x${string}`, contract.total_minted);
      const scanCount = Math.min(mintedCount, maxTokensPerCollection);
      let found = 0;

      if (mintedCount !== Number(contract.total_minted || 0)) {
        await supabase.from('user_contracts').update({ total_minted: mintedCount }).eq('contract_address', collection);
      }

      for (let tokenId = 0; tokenId < scanCount && found < Number(balance); tokenId++) {
        try {
          const owner = await (client as any).readContract({ address: collection as `0x${string}`, abi: ERC721_SYNC_ABI, functionName: 'ownerOf', args: [BigInt(tokenId)] }) as string;
          if (owner.toLowerCase() !== wallet) continue;
          found++;
          await syncToken(collection, tokenId, owner, chainId, contract.contract_name, contract.base_uri, contract.display_image);
          syncedCount++;
        } catch {
          // Skip missing token ids.
        }
      }
    } catch {
      // Wrong-chain or non-standard contracts are ignored; other contracts continue.
    }
  }

  return syncedCount;
}