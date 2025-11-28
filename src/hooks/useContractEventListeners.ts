import { useEffect } from 'react';
import { usePublicClient } from 'wagmi';
import { parseAbiItem } from 'viem';
import { useQueryClient } from '@tanstack/react-query';
import { useActivityRecorder } from './useActivityRecorder';
import { supabase } from '@/integrations/supabase/client';
import { 
  NFT_COLLECTION_FACTORY_CONFIG, 
  MARKETPLACE_CONTRACT_ADDRESS, 
  MARKETPLACE_ABI,
  NFT_COLLECTION_ABI,
  NFT_STAKING_CONFIG,
  ERC20_FACTORY_CONFIG
} from '@/config/contracts';
import { toast } from 'sonner';

/**
 * Hook to listen to all contract events and automatically record activities
 * This provides real-time tracking of all blockchain events
 */
export function useContractEventListeners() {
  const publicClient = usePublicClient();
  const activityRecorder = useActivityRecorder();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!publicClient) return;

    // Listen to NFT Factory - CollectionDeployed events
    const unwatchFactoryDeploy = publicClient.watchContractEvent({
      address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
      abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
      eventName: 'CollectionDeployed',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { collection, deployer, name, symbol } = log.args;
          
          activityRecorder.recordDeploy({
            collection_address: collection,
            transaction_hash: log.transactionHash,
            contract_name: `${name} (${symbol})`,
            deployment_type: 'nft',
          });

          toast.success(`Collection "${name}" deployed successfully!`);
        });
      },
    });

    // Listen to NFT Factory - Timelock events
    const unwatchProposalCreated = publicClient.watchContractEvent({
      address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
      abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
      eventName: 'ProposalCreated',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { proposalId, proposalType } = log.args;
          const type = proposalType === 1 ? 'Fee Change' : 'Treasury Change';
          toast.info(`Governance proposal created: ${type}`);
        });
      },
    });

    const unwatchProposalExecuted = publicClient.watchContractEvent({
      address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
      abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
      eventName: 'ProposalExecuted',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          toast.success('Governance proposal executed');
        });
      },
    });

    // Listen to Marketplace - NFTListed events
    const unwatchMarketplaceListed = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'NFTListed',
      onLogs: async (logs) => {
        for (const log of logs) {
          const { collection, tokenId, seller, price } = log.args;
          const priceInG = Number(price) / 1e18;
          
          // Insert or update marketplace_items
          const { error: upsertError } = await supabase
            .from('marketplace_items')
            .upsert({
              contract_address: collection.toLowerCase(),
              token_id: Number(tokenId),
              price: priceInG.toString(),
              seller_wallet_address: seller.toLowerCase(),
              is_active: true,
              listing_type: 'fixed_price',
              transaction_hash: log.transactionHash,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }, {
              onConflict: 'contract_address,token_id,seller_wallet_address',
              ignoreDuplicates: false,
            });

          if (upsertError) {
            console.error('❌ Error upserting marketplace_items on list:', upsertError);
          } else {
            console.log(`✅ Listed ${collection}/${tokenId} at ${priceInG}G - updated marketplace_items`);
          }

          // Update nft_metadata to set listing status
          await supabase
            .from('nft_metadata')
            .update({ 
              is_listed: true,
              price: priceInG.toString(),
              updated_at: new Date().toISOString(),
            })
            .eq('collection_address', collection.toLowerCase())
            .eq('token_id', Number(tokenId));

          activityRecorder.recordList({
            collection_address: collection,
            token_id: Number(tokenId),
            price: priceInG,
            transaction_hash: log.transactionHash,
          });

          toast.info('NFT listed on marketplace');
          
          // Invalidate queries to refresh UI
          queryClient.invalidateQueries({ queryKey: ['marketplace-listings'] });
          queryClient.invalidateQueries({ queryKey: ['user-marketplace-listings'] });
          queryClient.invalidateQueries({ queryKey: ['user-nfts-enriched-fast'] });
        }
      },
    });

    // Listen to Marketplace - NFTSold events
    const unwatchMarketplaceSold = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'NFTSold',
      onLogs: async (logs) => {
        for (const log of logs) {
          const { collection, tokenId, buyer, price } = log.args;
          
          // Get seller from database marketplace_items BEFORE the listing is deleted
          try {
            const { supabase } = await import('@/integrations/supabase/client');
            const { data: listingData } = await supabase
              .from('marketplace_items')
              .select('seller_wallet_address')
              .eq('contract_address', (collection as string).toLowerCase())
              .eq('token_id', Number(tokenId))
              .maybeSingle();
            
            const seller = listingData?.seller_wallet_address || '0x0000000000000000000000000000000000000000';
            const priceInG = Number(price) / 1e18;
            
            // Update marketplace_items to set is_active = false (sold)
            await supabase
              .from('marketplace_items')
              .update({ 
                is_active: false,
                updated_at: new Date().toISOString(),
              })
              .eq('contract_address', collection.toLowerCase())
              .eq('token_id', Number(tokenId))
              .eq('is_active', true);

            // Update nft_metadata to clear listing and update owner
            await supabase
              .from('nft_metadata')
              .update({ 
                is_listed: false,
                price: null,
                owner_address: buyer.toLowerCase(),
                updated_at: new Date().toISOString(),
              })
              .eq('collection_address', collection.toLowerCase())
              .eq('token_id', Number(tokenId));

            console.log(`✅ Sold ${collection}/${tokenId} - updated marketplace_items and ownership`);
            
            // Only record if we have a valid seller (not contract address)
            if (seller !== '0x0000000000000000000000000000000000000000' && 
                seller.toLowerCase() !== MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()) {
              // Record sale activity for seller
              activityRecorder.recordSale({
                collection_address: collection,
                token_id: Number(tokenId),
                price: priceInG,
                buyer_address: buyer,
                seller_address: seller, // Use seller from database
                transaction_hash: log.transactionHash,
              });
              
              // Record purchase activity for buyer
              activityRecorder.recordPurchase({
                collection_address: collection,
                token_id: Number(tokenId),
                price: priceInG,
                seller_address: seller, // Use seller from database
                transaction_hash: log.transactionHash,
              });
            }
            
            // Invalidate queries to refresh UI
            queryClient.invalidateQueries({ queryKey: ['marketplace-listings'] });
            queryClient.invalidateQueries({ queryKey: ['user-marketplace-listings'] });
            queryClient.invalidateQueries({ queryKey: ['user-nfts-enriched-fast'] });
            queryClient.invalidateQueries({ queryKey: ['wallet-nfts'] });
            
            toast.success('NFT sold successfully!');
          } catch (error) {
            console.error('Error recording NFT sale activity:', error);
            toast.success('NFT sold successfully!');
          }
        }
      },
    });

    // Listen to Marketplace - NFTDelisted events
    const unwatchMarketplaceDelisted = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'NFTDelisted',
      onLogs: async (logs) => {
        for (const log of logs) {
          const { collection, tokenId } = log.args;
          
          // Update marketplace_items to set is_active = false
          const { error: updateError } = await supabase
            .from('marketplace_items')
            .update({ 
              is_active: false,
              updated_at: new Date().toISOString(),
            })
            .eq('contract_address', collection.toLowerCase())
            .eq('token_id', Number(tokenId))
            .eq('is_active', true);

          if (updateError) {
            console.error('❌ Error updating marketplace_items on delist:', updateError);
          } else {
            console.log(`✅ Delisted ${collection}/${tokenId} - updated marketplace_items`);
          }

          // Update nft_metadata to clear listing status
          await supabase
            .from('nft_metadata')
            .update({ 
              is_listed: false,
              price: null,
              updated_at: new Date().toISOString(),
            })
            .eq('collection_address', collection.toLowerCase())
            .eq('token_id', Number(tokenId));

          activityRecorder.recordDelist({
            collection_address: collection,
            token_id: Number(tokenId),
            transaction_hash: log.transactionHash,
          });

          toast.info('NFT delisted from marketplace');
          
          // Invalidate queries to refresh UI
          queryClient.invalidateQueries({ queryKey: ['marketplace-listings'] });
          queryClient.invalidateQueries({ queryKey: ['user-marketplace-listings'] });
          queryClient.invalidateQueries({ queryKey: ['user-nfts-enriched-fast'] });
        }
      },
    });

    // Listen to Marketplace - V2 Offers events
    const unwatchOfferMade = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'OfferMade',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { collection, tokenId, offeror, amount } = log.args;
          toast.info(`Offer made: ${Number(amount) / 1e18} G`);
        });
      },
    });

    const unwatchOfferAccepted = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'OfferAccepted',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { collection, tokenId, seller, offeror, amount } = log.args;
          const priceInG = Number(amount) / 1e18;
          
          // Record sale activity for seller
          activityRecorder.recordSale({
            collection_address: collection,
            token_id: Number(tokenId),
            price: priceInG,
            buyer_address: offeror,
            seller_address: seller, // Pass explicit seller from event
            transaction_hash: log.transactionHash,
          });
          
          // Record purchase activity for buyer
          activityRecorder.recordPurchase({
            collection_address: collection,
            token_id: Number(tokenId),
            price: priceInG,
            seller_address: seller,
            transaction_hash: log.transactionHash,
          });
          
          toast.success('Offer accepted - NFT sold!');
        });
      },
    });

    const unwatchCollectionOfferMade = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'CollectionOfferMade',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { collection, offeror, price, quantity } = log.args;
          toast.info(`Collection offer made: ${Number(price) / 1e18} G for ${quantity} NFTs`);
        });
      },
    });

    // Listen to Marketplace - AuctionCreated events
    const unwatchAuctionCreated = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'AuctionCreated',
      onLogs: async (logs) => {
        for (const log of logs) {
          const { collection, tokenId, minBid, endTime } = log.args;
          const duration = 0; // Duration no longer exists in ABI
          const seller = '0x'; // Seller no longer exists in ABI
          const minBidInG = Number(minBid) / 1e18;
          
          // For auctions, only record 'auction_start' activity (NOT 'list')
          // This will be recorded in useMarketplace.ts createAuction function
          // DO NOT call activityRecorder.recordList() here to avoid confusion

          // Update marketplace_items with auction details
          try {
            const endTime = new Date(Date.now() + Number(duration) * 1000);
            
            await supabase
              .from('marketplace_items')
              .update({
                listing_type: 'auction',
                start_price: minBidInG,
                auction_start_time: new Date().toISOString(),
                auction_end_time: endTime.toISOString(),
                highest_bid: minBidInG,
                highest_bidder_wallet: null,
                updated_at: new Date().toISOString(),
              })
              .eq('contract_address', collection.toLowerCase())
              .eq('token_id', Number(tokenId))
              .eq('is_active', true);
          } catch (error) {
            console.error('Error updating auction details:', error);
          }

          toast.info('Auction created successfully!');
        }
      },
    });

    // Listen to Marketplace - BidPlaced events
    const unwatchBidPlaced = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'BidPlaced',
      onLogs: async (logs) => {
        for (const log of logs) {
          const { collection, tokenId, bidder, bid } = log.args;
          const bidInG = Number(bid) / 1e18;
          
          // Update marketplace_items with new highest bid
          try {
            await supabase
              .from('marketplace_items')
              .update({
                highest_bid: bidInG,
                highest_bidder_wallet: bidder,
                updated_at: new Date().toISOString(),
              })
              .eq('contract_address', collection.toLowerCase())
              .eq('token_id', Number(tokenId))
              .eq('is_active', true);
            
            // Also update nft_metadata for consistency
            await supabase
              .from('nft_metadata')
              .update({
                price: bidInG,
                updated_at: new Date().toISOString(),
              })
              .eq('collection_address', collection.toLowerCase())
              .eq('token_id', Number(tokenId))
              .eq('is_listed', true);
              
            toast.info(`New bid placed: ${bidInG.toFixed(4)} G`);
          } catch (error) {
            console.error('Error updating bid in database:', error);
            toast.info(`New bid placed: ${bidInG.toFixed(4)} G`);
          }
        }
      },
    });

    // Listen to Marketplace - AuctionEnded events
    const unwatchAuctionEnded = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'AuctionEnded',
      onLogs: async (logs) => {
        for (const log of logs) {
          const { collection, tokenId, winner, amount } = log.args;
          
          if (winner !== '0x0000000000000000000000000000000000000000') {
            // Get seller from database marketplace_items BEFORE auction is deleted
            try {
              const { supabase } = await import('@/integrations/supabase/client');
              const { data: listingData } = await supabase
                .from('marketplace_items')
                .select('seller_wallet_address')
                .eq('contract_address', (collection as string).toLowerCase())
                .eq('token_id', Number(tokenId))
                .maybeSingle();
              
              const seller = listingData?.seller_wallet_address || '0x0000000000000000000000000000000000000000';
              const priceInG = Number(amount) / 1e18;
              
              // Only record if we have a valid seller
              if (seller !== '0x0000000000000000000000000000000000000000' &&
                  seller.toLowerCase() !== MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()) {
                // Record sale activity for seller
                activityRecorder.recordSale({
                  collection_address: collection,
                  token_id: Number(tokenId),
                  price: priceInG,
                  buyer_address: winner,
                  seller_address: seller, // Use seller from database
                  transaction_hash: log.transactionHash,
                });
                
                // Record purchase activity for buyer
                activityRecorder.recordPurchase({
                  collection_address: collection,
                  token_id: Number(tokenId),
                  price: priceInG,
                  seller_address: seller, // Use seller from database
                  transaction_hash: log.transactionHash,
                });
                
                // Record auction_completed activity (for tracking auctions won)
                await supabase.from('activities').insert({
                  activity_type: 'auction_completed',
                  from_address: seller.toLowerCase(),
                  to_address: (winner as string).toLowerCase(),
                  buyer_address: (winner as string).toLowerCase(),
                  seller_address: seller.toLowerCase(),
                  collection_address: (collection as string).toLowerCase(),
                  token_id: Number(tokenId),
                  price: priceInG,
                  currency: 'G',
                  transaction_hash: log.transactionHash,
                });
              }
              
              // Mark marketplace item as inactive (auction ended)
              await supabase
                .from('marketplace_items')
                .update({
                  is_active: false,
                  updated_at: new Date().toISOString(),
                })
                .eq('contract_address', collection.toLowerCase())
                .eq('token_id', Number(tokenId));
              
              // Mark NFT as not listed
              await supabase
                .from('nft_metadata')
                .update({
                  is_listed: false,
                  updated_at: new Date().toISOString(),
                })
                .eq('collection_address', collection.toLowerCase())
                .eq('token_id', Number(tokenId));
              
              toast.success('Auction ended - NFT sold!');
            } catch (error) {
              console.error('Error recording auction end activity:', error);
              toast.success('Auction ended - NFT sold!');
            }
          } else {
            // Auction ended with no winner - mark as inactive
            try {
              await supabase
                .from('marketplace_items')
                .update({
                  is_active: false,
                  updated_at: new Date().toISOString(),
                })
                .eq('contract_address', collection.toLowerCase())
                .eq('token_id', Number(tokenId));
              
              await supabase
                .from('nft_metadata')
                .update({
                  is_listed: false,
                  updated_at: new Date().toISOString(),
                })
                .eq('collection_address', collection.toLowerCase())
                .eq('token_id', Number(tokenId));
            } catch (error) {
              console.error('Error updating auction end in database:', error);
            }
            
            toast.info('Auction ended with no winner');
          }
        }
      },
    });

    // Listen to Marketplace - AuctionCancelled events
    const unwatchAuctionCancelled = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'AuctionCancelled',
      onLogs: async (logs) => {
        for (const log of logs) {
          const { collection, tokenId } = log.args;
          
          try {
            // Mark marketplace item as inactive
            await supabase
              .from('marketplace_items')
              .update({
                is_active: false,
                updated_at: new Date().toISOString(),
              })
              .eq('contract_address', collection.toLowerCase())
              .eq('token_id', Number(tokenId));
            
            // Mark NFT as not listed
            await supabase
              .from('nft_metadata')
              .update({
                is_listed: false,
                updated_at: new Date().toISOString(),
              })
              .eq('collection_address', collection.toLowerCase())
              .eq('token_id', Number(tokenId));
            
            toast.info('Auction cancelled');
          } catch (error) {
            console.error('Error updating cancelled auction:', error);
            toast.info('Auction cancelled');
          }
        }
      },
    });

    // Cleanup all watchers
    return () => {
      unwatchFactoryDeploy();
      unwatchProposalCreated();
      unwatchProposalExecuted();
      unwatchMarketplaceListed();
      unwatchMarketplaceSold();
      unwatchMarketplaceDelisted();
      unwatchOfferMade();
      unwatchOfferAccepted();
      unwatchCollectionOfferMade();
      unwatchAuctionCreated();
      unwatchBidPlaced();
      unwatchAuctionEnded();
      unwatchAuctionCancelled();
    };
  }, [publicClient, activityRecorder]);
}

/**
 * Hook to listen to events from a specific NFT collection
 * @param collectionAddress - The address of the NFT collection to listen to
 */
export function useCollectionEventListener(collectionAddress: string | undefined) {
  const publicClient = usePublicClient();
  const activityRecorder = useActivityRecorder();

  useEffect(() => {
    if (!publicClient || !collectionAddress) return;

    // Listen to NFTMinted events from the collection
    const unwatchMint = publicClient.watchContractEvent({
      address: collectionAddress as `0x${string}`,
      abi: NFT_COLLECTION_ABI,
      eventName: 'NFTMinted',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { minter, tokenId, mintPrice } = log.args;
          
          activityRecorder.recordMint({
            collection_address: collectionAddress,
            token_id: Number(tokenId),
            transaction_hash: log.transactionHash,
          });

          toast.success(`NFT #${tokenId} minted successfully!`);
        });
      },
    });

    // Listen to Transfer events (for secondary transfers)
    const unwatchTransfer = publicClient.watchEvent({
      address: collectionAddress as `0x${string}`,
      event: parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'),
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { from, to, tokenId } = log.args;
          
          // Skip mint events (from address 0)
          if (from === '0x0000000000000000000000000000000000000000') return;
          
          activityRecorder.recordTransfer({
            collection_address: collectionAddress,
            token_id: Number(tokenId),
            to_address: to,
            transaction_hash: log.transactionHash,
          });
        });
      },
    });

    return () => {
      unwatchMint();
      unwatchTransfer();
    };
  }, [publicClient, collectionAddress, activityRecorder]);
}

/**
 * Hook to listen to staking events
 */
export function useStakingEventListener() {
  const publicClient = usePublicClient();
  const activityRecorder = useActivityRecorder();

  useEffect(() => {
    if (!publicClient) return;

    // Listen to NFTStaked events
    const unwatchStaked = publicClient.watchContractEvent({
      address: NFT_STAKING_CONFIG.address as `0x${string}`,
      abi: NFT_STAKING_CONFIG.abi,
      eventName: 'NFTStaked',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { staker, collection, tokenId, autoUnlock } = log.args;
          
          // Record staking activity
          activityRecorder.recordStake({
            collection_address: collection,
            token_id: Number(tokenId),
            transaction_hash: log.transactionHash,
          });
          
          toast.success(`NFT #${tokenId} staked${autoUnlock ? ' with auto-unlock' : ''}!`);
        });
      },
    });

    // Listen to NFTUnstaked events
    const unwatchUnstaked = publicClient.watchContractEvent({
      address: NFT_STAKING_CONFIG.address as `0x${string}`,
      abi: NFT_STAKING_CONFIG.abi,
      eventName: 'NFTUnstaked',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { staker, collection, tokenId } = log.args;
          
          // Record unstaking activity
          activityRecorder.recordUnstake({
            collection_address: collection,
            token_id: Number(tokenId),
            transaction_hash: log.transactionHash,
          });
          
          toast.success(`NFT #${tokenId} unstaked successfully!`);
        });
      },
    });

    return () => {
      unwatchStaked();
      unwatchUnstaked();
    };
  }, [publicClient, activityRecorder]);
}

/**
 * Hook to listen to ERC20 token factory events
 */
export function useTokenFactoryEventListener() {
  const publicClient = usePublicClient();
  const activityRecorder = useActivityRecorder();

  useEffect(() => {
    if (!publicClient) return;

    // Listen to TokenDeployed events
    const unwatchTokenDeploy = publicClient.watchContractEvent({
      address: ERC20_FACTORY_CONFIG.address as `0x${string}`,
      abi: ERC20_FACTORY_CONFIG.abi,
      eventName: 'TokenDeployed',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { token, creator, name, symbol, supply } = log.args;
          
          activityRecorder.recordDeploy({
            collection_address: token,
            transaction_hash: log.transactionHash,
            contract_name: `${name} (${symbol})`,
            deployment_type: 'token',
          });
          
          toast.success(`Token "${name}" (${symbol}) deployed successfully!`);
        });
      },
    });

    // Listen to V2 Vesting events
    const unwatchVestingCreated = publicClient.watchContractEvent({
      address: ERC20_FACTORY_CONFIG.address as `0x${string}`,
      abi: ERC20_FACTORY_CONFIG.abi,
      eventName: 'VestingScheduleCreated',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { scheduleId, beneficiary, amount } = log.args;
          toast.info(`Vesting schedule created: ${Number(amount) / 1e18} tokens`);
        });
      },
    });

    const unwatchTokensVested = publicClient.watchContractEvent({
      address: ERC20_FACTORY_CONFIG.address as `0x${string}`,
      abi: ERC20_FACTORY_CONFIG.abi,
      eventName: 'TokensVested',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { beneficiary, amount } = log.args;
          toast.success(`Tokens vested: ${Number(amount) / 1e18}`);
        });
      },
    });

    return () => {
      unwatchTokenDeploy();
      unwatchVestingCreated();
      unwatchTokensVested();
    };
  }, [publicClient, activityRecorder]);
}
