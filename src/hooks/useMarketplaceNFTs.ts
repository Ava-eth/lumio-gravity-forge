import { useState, useEffect } from 'react'
import { useReadContract, usePublicClient } from 'wagmi'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts'
import { gravityChain } from '@/config/wagmi'
import { supabase } from '@/integrations/supabase/client'
import { encodeFunctionData, decodeFunctionResult } from 'viem'

export interface NFTWithListing {
  collection: string
  tokenId: bigint
  owner: string
  price: bigint
  active: boolean
  metadataURI: string
  formattedPrice: string
  metadata?: {
    name: string
    description: string
    image: string
    attributes: any[]
  }
}

export const useMarketplaceNFTs = () => {
  const [nfts, setNfts] = useState<NFTWithListing[]>([])
  const [loading, setLoading] = useState(true)
  const publicClient = usePublicClient()

  // V2 Marketplace: Use getAllFactoryCollections() to get collections from ALL added factories
  // (V1 had getFactoryCollections() for single factory - V2 supports multi-factory)
  const { data: collections } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getAllFactoryCollections',
  })

  useEffect(() => {
    const fetchAllNFTs = async () => {
      if (!collections || !(collections as string[]).length || !publicClient) {
        setLoading(false)
        return
      }

      setLoading(true)
      const allNFTs: NFTWithListing[] = []

      try {
        for (const collection of collections as string[]) {
          // Get NFTs from nft_metadata for this collection
          const { data: dbNFTs } = await supabase
            .from('nft_metadata')
            .select('*')
            .eq('collection_address', collection.toLowerCase())

          if (dbNFTs && dbNFTs.length > 0) {
            for (const nft of dbNFTs) {
              try {
                // Get listing data directly from contract
                const listingData = (await publicClient.readContract({
                  address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                  abi: MARKETPLACE_ABI,
                  functionName: 'listings',
                  args: [collection as `0x${string}`, BigInt(nft.token_id || 0)]
                } as any)) as readonly [string, bigint, string, bigint, boolean, boolean, string]

                const [, , seller, price, active] = listingData

                if (active) {
                  allNFTs.push({
                    collection,
                    tokenId: BigInt(nft.token_id || 0),
                    owner: seller,
                    price,
                    active,
                    metadataURI: nft.metadata_uri || '',
                    formattedPrice: `${(Number(price) / 1e18).toFixed(4)} G`,
                    metadata: {
                      name: nft.name,
                      description: nft.description || '',
                      image: nft.image_url,
                      attributes: Array.isArray(nft.attributes) ? nft.attributes : []
                    }
                  })
                }
              } catch (err) {
                console.error(`Error fetching listing for NFT ${nft.token_id}:`, err)
              }
            }
          }
        }

        setNfts(allNFTs)
      } catch (error) {
        console.error('Error fetching NFTs:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchAllNFTs()
  }, [collections, publicClient])

  return {
    nfts,
    loading,
    collections: collections as string[] || []
  }
}
