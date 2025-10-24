import { useState, useEffect } from 'react'
import { useReadContract, usePublicClient } from 'wagmi'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/wagmi'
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

  // Get all collections from factory via marketplace contract
  const { data: collections } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getFactoryCollections',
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
          // Get NFTs from database for this collection
          const { data: dbNFTs } = await supabase
            .from('nfts')
            .select('*')
            .eq('contract_address', collection.toLowerCase())

          if (dbNFTs && dbNFTs.length > 0) {
            for (const nft of dbNFTs) {
              try {
                // Use the marketplace contract's getNFTDetails function
                const result = (await publicClient.readContract({
                  address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                  abi: MARKETPLACE_ABI,
                  functionName: 'getNFTDetails',
                  args: [collection as `0x${string}`, BigInt(nft.token_id || 0)]
                } as any)) as readonly [string, bigint, boolean, string, string]

                const [owner, price, active, metadataURI, formattedPrice] = result

                allNFTs.push({
                  collection,
                  tokenId: BigInt(nft.token_id || 0),
                  owner,
                  price,
                  active,
                  metadataURI: metadataURI || nft.metadata_uri || '',
                  formattedPrice: (formattedPrice || '0 G').replace('ETH', 'G'),
                  metadata: {
                    name: nft.name,
                    description: nft.description || '',
                    image: nft.image_url,
                    attributes: Array.isArray(nft.attributes) ? nft.attributes : []
                  }
                })
              } catch (err) {
                console.error(`Error fetching details for NFT ${nft.token_id}:`, err)
                // Fallback to database data if contract call fails
                allNFTs.push({
                  collection,
                  tokenId: BigInt(nft.token_id || 0),
                  owner: nft.owner_id || '',
                  price: BigInt(0),
                  active: false,
                  metadataURI: nft.metadata_uri || '',
                  formattedPrice: '0 G',
                  metadata: {
                    name: nft.name,
                    description: nft.description || '',
                    image: nft.image_url,
                    attributes: Array.isArray(nft.attributes) ? nft.attributes : []
                  }
                })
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
