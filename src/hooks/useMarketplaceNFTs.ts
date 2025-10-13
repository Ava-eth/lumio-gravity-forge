import { useState, useEffect } from 'react'
import { useReadContract } from 'wagmi'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/wagmi'
import { supabase } from '@/integrations/supabase/client'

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

  // Get all collections from factory
  const { data: collections } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getFactoryCollections',
  })

  useEffect(() => {
    const fetchAllNFTs = async () => {
      if (!collections || !(collections as string[]).length) {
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

          if (dbNFTs) {
            for (const nft of dbNFTs) {
              // Get listing details from contract
              const response = await fetch('https://rpc.gravity.xyz', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  jsonrpc: '2.0',
                  id: 1,
                  method: 'eth_call',
                  params: [{
                    to: MARKETPLACE_CONTRACT_ADDRESS,
                    data: '0x...' // getNFTDetails selector + params
                  }, 'latest']
                })
              })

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

        setNfts(allNFTs)
      } catch (error) {
        console.error('Error fetching NFTs:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchAllNFTs()
  }, [collections])

  return {
    nfts,
    loading,
    collections: collections as string[] || []
  }
}
