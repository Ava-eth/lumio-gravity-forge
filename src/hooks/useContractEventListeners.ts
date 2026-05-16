import { useEffect } from 'react';
import { usePublicClient, useAccount } from 'wagmi';
import { parseAbiItem, formatEther } from 'viem';
import { useQueryClient } from '@tanstack/react-query';
import { useActivityRecorder } from './useActivityRecorder';
import { supabase } from '@/integrations/supabase/client';
import { 
  NFT_COLLECTION_FACTORY_CONFIG,
  NFT_COLLECTION_FACTORY_V3_CONFIG, 
  MARKETPLACE_CONTRACT_ADDRESS, 
  MARKETPLACE_ABI,
  NFT_COLLECTION_ABI,
  NFT_STAKING_CONFIG,
  ERC20_FACTORY_CONFIG,
  getMarketplaceConfigForChain,
  getFactoryConfigForChain,
  getFactoryV3ConfigForChain,
  GRAVITY_LAUNCHPAD_LEGACY,
  GRAVITY_LAUNCHPAD_V3,
  MONAD_CONTRACTS,
} from '@/config/contracts';
import { LAUNCHPAD_FACTORY_ABI, getLaunchpadProjectReadAbi } from './useLaunchpadFactory';
import { monadChain, gravityChain } from '@/config/chains';
import { toast } from 'sonner';

const DEBUG = import.meta.env.DEV && false;

interface EventListenerOptions {
  enabled?: boolean;
}

/**
 * Hook to listen to all contract events and automatically record activities
 * This provides real-time tracking of all blockchain events
 */
export function useContractEventListeners(options: EventListenerOptions = {}) {
  const { enabled = true } = options;
  const publicClient = usePublicClient();
  const { address: connectedAddress, chain } = useAccount();
  const activityRecorder = useActivityRecorder();
  const queryClient = useQueryClient();

  // Get chain-aware contract addresses
  const currentChainId = chain?.id;
  const isGravity = currentChainId === gravityChain.id;
  const isMonad = currentChainId === monadChain.id;
  const marketplaceConfig = getMarketplaceConfigForChain(currentChainId);
  const factoryConfig = getFactoryConfigForChain(currentChainId);
  const factoryV3Config = getFactoryV3ConfigForChain(currentChainId);

  useEffect(() => {
    if (!publicClient || !enabled) return;

    // Listen to NFT Factory - CollectionDeployed events (chain-aware)
    const unwatchFactoryDeploy = publicClient.watchContractEvent({
      address: factoryConfig.address as `0x${string}`,
      abi: factoryConfig.abi,
      eventName: 'CollectionDeployed',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          // V2 has: collection (indexed), owner (indexed), name, symbol
          // V1 had: collection (indexed), deployer (indexed), name, symbol
          const { collection, owner, name, symbol } = log.args;
          const deployerAddress = owner; // V2 renamed 'deployer' to 'owner'
          
          // Only record activity if the connected user is the deployer/owner
          // This prevents duplicate records when multiple users have the app open
          if (connectedAddress && deployerAddress?.toLowerCase() === connectedAddress.toLowerCase()) {
            activityRecorder.recordDeploy({
              collection_address: collection,
              transaction_hash: log.transactionHash,
              contract_name: `${name} (${symbol})`,
              deployment_type: 'nft',
            });
          }

          toast.success(`Collection "${name}" deployed successfully!`);
        });
      },
    });

    // Listen to NFT Factory V3 - CollectionDeployed events
    // V3 uses 'owner' field like V2
    const unwatchFactoryV3Deploy = publicClient.watchContractEvent({
      address: factoryV3Config.address as `0x${string}`,
      abi: factoryV3Config.abi,
      eventName: 'CollectionDeployed',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          // V3 has: collection (indexed), owner (indexed), name, symbol
          const { collection, owner, name, symbol } = log.args;
          const deployerAddress = owner;
          
          // Only record activity if the connected user is the deployer/owner
          if (connectedAddress && deployerAddress?.toLowerCase() === connectedAddress.toLowerCase()) {
            activityRecorder.recordDeploy({
              collection_address: collection,
              transaction_hash: log.transactionHash,
              contract_name: `${name} (${symbol})`,
              deployment_type: 'nft',
            });
          }

          toast.success(`V3 Collection "${name}" deployed successfully!`);
        });
      },
    });

    // Note: V2 Factory doesn't have ProposalCreated/ProposalExecuted events (V1 only)
    // These event listeners are disabled for V2 compatibility

    // Listen to Marketplace - NFTListed events
    const unwatchMarketplaceListed = publicClient.watchContractEvent({
      address: marketplaceConfig.address as `0x${string}`,
      abi: marketplaceConfig.abi,
      eventName: 'NFTListed',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          // Activity recording is handled by useMarketplaceEventListener to prevent duplicates
          toast.info('NFT listed on marketplace');
        });
      },
    });

    // Listen to Marketplace - NFTSold events
    const unwatchMarketplaceSold = publicClient.watchContractEvent({
      address: marketplaceConfig.address as `0x${string}`,
      abi: marketplaceConfig.abi,
      eventName: 'NFTSold',
      onLogs: async (logs) => {
        for (const log of logs) {
          // Activity recording is handled by useMarketplaceEventListener to prevent duplicates
          toast.success('NFT sold successfully!');
        }
      },
    });

    // Listen to Marketplace - NFTDelisted events
    const unwatchMarketplaceDelisted = publicClient.watchContractEvent({
      address: marketplaceConfig.address as `0x${string}`,
      abi: marketplaceConfig.abi,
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
            DEBUG && console.log(`✅ Delisted ${collection}/${tokenId} - updated marketplace_items`);
          }

          // Update nft_metadata to clear listing status
          await supabase
            .from('nft_metadata')
            .update({ 
              is_listed: false,
              price: null,
              seller_address: null,
              marketplace_contract: null,
              updated_at: new Date().toISOString(),
            })
            .eq('collection_address', collection.toLowerCase())
            .eq('token_id', Number(tokenId));

          // Activity recording is handled by useMarketplaceEventListener to prevent duplicates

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
      address: marketplaceConfig.address as `0x${string}`,
      abi: marketplaceConfig.abi,
      eventName: 'OfferMade',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { collection, tokenId, offeror, amount } = log.args;
          toast.info(`Offer made: ${Number(amount) / 1e18} G`);
        });
      },
    });

    const unwatchOfferAccepted = publicClient.watchContractEvent({
      address: marketplaceConfig.address as `0x${string}`,
      abi: marketplaceConfig.abi,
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
      address: marketplaceConfig.address as `0x${string}`,
      abi: marketplaceConfig.abi,
      eventName: 'CollectionOfferMade',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { collection, offeror, price, quantity } = log.args;
          toast.info(`Collection offer made: ${Number(price) / 1e18} G for ${quantity} NFTs`);
        });
      },
    });

    // Listen to Marketplace - AuctionCreated events
    // V2 Marketplace: event AuctionCreated(collection indexed, tokenId indexed, seller, startingPrice, endTime)
    const unwatchAuctionCreated = publicClient.watchContractEvent({
      address: marketplaceConfig.address as `0x${string}`,
      abi: marketplaceConfig.abi,
      eventName: 'AuctionCreated',
      onLogs: async (logs) => {
        for (const log of logs) {
          // V2 has: collection, tokenId, seller, startingPrice, endTime
          const { collection, tokenId, seller, startingPrice, endTime } = log.args;
          const startingPriceInG = Number(startingPrice) / 1e18;
          
          // For auctions, only record 'auction_start' activity (NOT 'list')
          // This will be recorded in useMarketplace.ts createAuction function
          // DO NOT call activityRecorder.recordList() here to avoid confusion

          // Update marketplace_items with auction details
          try {
            await supabase
              .from('marketplace_items')
              .update({
                listing_type: 'auction',
                start_price: startingPriceInG,
                auction_start_time: new Date().toISOString(),
                auction_end_time: new Date(Number(endTime) * 1000).toISOString(),
                highest_bid: startingPriceInG,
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

    // Listen to Marketplace - AuctionBidPlaced events (V2 renamed from BidPlaced)
    const unwatchBidPlaced = publicClient.watchContractEvent({
      address: marketplaceConfig.address as `0x${string}`,
      abi: marketplaceConfig.abi,
      eventName: 'AuctionBidPlaced',
      onLogs: async (logs) => {
        for (const log of logs) {
          // V2 has: collection, tokenId, bidder, amount
          const { collection, tokenId, bidder, amount } = log.args;
          const bidInG = Number(amount) / 1e18;
          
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
      address: marketplaceConfig.address as `0x${string}`,
      abi: marketplaceConfig.abi,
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
              
              // Activity recording is handled by useMarketplaceEventListener to prevent duplicates
              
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
      address: marketplaceConfig.address as `0x${string}`,
      abi: marketplaceConfig.abi,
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
      unwatchFactoryV3Deploy();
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
  }, [publicClient, activityRecorder, enabled, currentChainId]);
}

/**
 * Hook to listen to events from a specific NFT collection
 * @param collectionAddress - The address of the NFT collection to listen to
 */
export function useCollectionEventListener(collectionAddress: string | undefined) {
  const publicClient = usePublicClient();
  const activityRecorder = useActivityRecorder();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!publicClient || !collectionAddress) return;

    // Listen to NFTMinted events from the collection
    const unwatchMint = publicClient.watchContractEvent({
      address: collectionAddress as `0x${string}`,
      abi: NFT_COLLECTION_ABI,
      eventName: 'NFTMinted',
      onLogs: async (logs) => {
        for (const log of logs) {
          const { minter, tokenId, mintPrice } = log.args;
          
          try {
            // 1. Insert/update nft_metadata table (primary NFT data source)
            const { error: metadataError } = await supabase
              .from('nft_metadata')
              .upsert({
                collection_address: collectionAddress.toLowerCase(),
                token_id: Number(tokenId),
                owner_address: minter.toLowerCase(),
                name: `NFT #${tokenId}`,
                description: `Minted NFT from collection`,
                is_listed: false,
                last_synced_at: new Date().toISOString(),
              }, {
                onConflict: 'collection_address,token_id',
              });
            
            if (metadataError) {
              console.error('Failed to create nft_metadata record:', metadataError);
            } else {
              console.log(`✅ Created nft_metadata record for NFT #${tokenId}`);
            }
            
            // 2. Record activity (for activity feed)
            activityRecorder.recordMint({
              minter_address: minter,
              collection_address: collectionAddress,
              token_id: Number(tokenId),
              transaction_hash: log.transactionHash,
            });
            
            // 3. Invalidate queries to refresh UI
            queryClient.invalidateQueries({
              queryKey: ['user-nfts-enriched-fast', minter.toLowerCase()],
            });
            queryClient.invalidateQueries({
              queryKey: ['wallet-nfts-hybrid', minter.toLowerCase()],
            });
            
            toast.success(`NFT #${tokenId} minted successfully!`);
          } catch (error) {
            console.error(`Failed to process mint for NFT #${tokenId}:`, error);
          }
        }
      },
    });

    // Listen to Transfer events (for tracking ownership changes)
    const unwatchTransfer = publicClient.watchContractEvent({
      address: collectionAddress as `0x${string}`,
      abi: NFT_COLLECTION_ABI,
      eventName: 'Transfer',
      onLogs: (logs: any) => {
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
export function useStakingEventListener(options: EventListenerOptions = {}) {
  const { enabled = true } = options;
  const publicClient = usePublicClient();
  const activityRecorder = useActivityRecorder();

  useEffect(() => {
    if (!publicClient || !enabled) return;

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
  }, [publicClient, activityRecorder, enabled]);
}

/**
 * Hook to listen to ERC20 token factory events
 */
export function useTokenFactoryEventListener(options: EventListenerOptions = {}) {
  const { enabled = true } = options;
  const publicClient = usePublicClient();
  const { address: connectedAddress } = useAccount();
  const activityRecorder = useActivityRecorder();

  useEffect(() => {
    if (!publicClient || !enabled) return;

    // Listen to TokenDeployed events
    const unwatchTokenDeploy = publicClient.watchContractEvent({
      address: ERC20_FACTORY_CONFIG.address as `0x${string}`,
      abi: ERC20_FACTORY_CONFIG.abi,
      eventName: 'TokenDeployed',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { token, creator, name, symbol, supply } = log.args;
          
          // Only record activity if the connected user is the creator
          // This prevents duplicate records when multiple users have the app open
          if (connectedAddress && creator?.toLowerCase() === connectedAddress.toLowerCase()) {
            activityRecorder.recordDeploy({
              collection_address: token,
              transaction_hash: log.transactionHash,
              contract_name: `${name} (${symbol})`,
              deployment_type: 'token',
            });
          }
          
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
  }, [publicClient, activityRecorder, enabled]);
}

/**
 * Hook to listen to Launchpad Factory events for real-time updates
 */
export function useLaunchpadEventListener(options: EventListenerOptions = {}) {
  const { enabled = true } = options;
  const publicClient = usePublicClient();
  const { address: connectedAddress, chain } = useAccount();
  const queryClient = useQueryClient();
  const currentChainId = chain?.id;
  const launchpadAddresses = currentChainId === monadChain.id
    ? [MONAD_CONTRACTS.LAUNCHPAD]
    : [GRAVITY_LAUNCHPAD_V3, GRAVITY_LAUNCHPAD_LEGACY];

  useEffect(() => {
    if (!publicClient || !enabled) return;
    const validLaunchpadAddresses = launchpadAddresses.filter(
      (address) => address && address !== '0x0000000000000000000000000000000000000000'
    ) as `0x${string}`[];
    if (validLaunchpadAddresses.length === 0) return;

    // Listen to ProjectCreated events
    const unwatchProjectCreated = publicClient.watchContractEvent({
      address: validLaunchpadAddresses,
      abi: LAUNCHPAD_FACTORY_ABI,
      eventName: 'ProjectCreated',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { projectId, creator, token, mode } = log.args;
          const modeNames = ['Deploy Only', 'Presale', 'Degen', 'ICO', 'IDO', 'TGE', 'Fair Launch'];
          const modeName = modeNames[mode] || 'Unknown';
          
          toast.success(`New ${modeName} project created!`, {
            description: `Project #${projectId} by ${creator?.slice(0, 6)}...${creator?.slice(-4)}`,
          });

          // Invalidate launchpad queries to refresh data
          queryClient.invalidateQueries({ queryKey: ['launchpad'] });
        });
      },
    });

    // Listen to ContributionMade events
    const unwatchContribution = publicClient.watchContractEvent({
      address: validLaunchpadAddresses,
      abi: LAUNCHPAD_FACTORY_ABI,
      eventName: 'ContributionMade',
      onLogs: (logs) => {
        logs.forEach(async (log: any) => {
          const { projectId, contributor, amount, totalRaised } = log.args;
          const factoryAddress = (log.address as string | undefined)?.toLowerCase();
          const isLegacyEvent = factoryAddress === GRAVITY_LAUNCHPAD_LEGACY.toLowerCase();
          
          // Only show toast for the connected user's contributions
          if (connectedAddress && contributor?.toLowerCase() === connectedAddress.toLowerCase()) {
            toast.success(`Contribution successful!`, {
              description: `You contributed ${formatEther(amount)} G to project #${projectId}`,
            });
          }

          // Sync on-chain raised amount to Supabase
          try {
            let raisedG = Number(formatEther(totalRaised));
            let participants = 0;

            try {
              const onChainProject = await (publicClient.readContract as any)({
                address: log.address,
                abi: getLaunchpadProjectReadAbi(log.address),
                functionName: 'getProject',
                args: [projectId],
              }) as any;
              raisedG = Number(formatEther(onChainProject.totalRaised));
              participants = Number(onChainProject.participants);
            } catch (readErr) {
              console.warn('[Launchpad] Could not read project participants after contribution:', readErr);
            }

            const { data: matchingProjects, error: lookupError } = await supabase
              .from('launchpad_projects')
              .select('id, factory_address')
              .eq('chain_project_id', Number(projectId));

            if (lookupError) throw lookupError;

            const dbProject = (matchingProjects || []).find((project: any) => {
              const dbFactory = project.factory_address?.toLowerCase?.();
              return dbFactory === factoryAddress || (isLegacyEvent && !dbFactory);
            });

            if (!dbProject?.id) {
              console.warn('[Launchpad] No matching DB project for contribution event', { projectId: Number(projectId), factoryAddress });
              return;
            }

            const updatePayload: Record<string, any> = {
              raised_amount: raisedG,
              updated_at: new Date().toISOString(),
            };
            if (participants > 0) updatePayload.participants_count = participants;

            const { error } = await supabase
              .from('launchpad_projects')
              .update(updatePayload)
              .eq('id', dbProject.id);

            if (error) {
              console.error('[Launchpad] Failed to sync raised amount to DB:', error);
            } else {
              console.log(`[Launchpad] Synced raised amount + participants for project #${projectId}`);
            }

            // Also upsert the contribution record
            const contribAmountG = Number(formatEther(amount));
            await supabase
              .from('launchpad_contributions')
              .upsert({
                project_id: dbProject.id,
                contributor_wallet: contributor.toLowerCase(),
                amount: contribAmountG,
                tokens_allocated: 0,
                tx_hash: log.transactionHash || null,
              }, {
                onConflict: 'project_id,contributor_wallet',
              });
          } catch (syncErr) {
            console.error('[Launchpad] Error syncing contribution:', syncErr);
          }

          // Invalidate project queries to refresh contribution data
          queryClient.invalidateQueries({ queryKey: ['launchpad'] });
        });
      },
    });

    // Listen to TokensClaimed events
    const unwatchTokensClaimed = publicClient.watchContractEvent({
      address: validLaunchpadAddresses,
      abi: LAUNCHPAD_FACTORY_ABI,
      eventName: 'TokensClaimed',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { projectId, user, amount } = log.args;
          
          if (connectedAddress && user?.toLowerCase() === connectedAddress.toLowerCase()) {
            toast.success(`Tokens claimed!`, {
              description: `You claimed ${formatEther(amount)} tokens from project #${projectId}`,
            });
          }

          queryClient.invalidateQueries({ queryKey: ['launchpad', 'project', Number(projectId)] });
        });
      },
    });

    // Listen to RefundProcessed events
    const unwatchRefund = publicClient.watchContractEvent({
      address: validLaunchpadAddresses,
      abi: LAUNCHPAD_FACTORY_ABI,
      eventName: 'RefundProcessed',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { projectId, user, amount } = log.args;
          
          if (connectedAddress && user?.toLowerCase() === connectedAddress.toLowerCase()) {
            toast.success(`Refund processed!`, {
              description: `You received ${formatEther(amount)} G refund from project #${projectId}`,
            });
          }

          queryClient.invalidateQueries({ queryKey: ['launchpad', 'project', Number(projectId)] });
        });
      },
    });

    // Listen to ProjectLaunched events
    const unwatchProjectLaunched = publicClient.watchContractEvent({
      address: validLaunchpadAddresses,
      abi: LAUNCHPAD_FACTORY_ABI,
      eventName: 'ProjectLaunched',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { projectId, totalRaised, liquidity } = log.args;
          
          toast.success(`Project #${projectId} launched!`, {
            description: `Raised ${formatEther(totalRaised)} G, ${formatEther(liquidity)} G in liquidity`,
          });

          queryClient.invalidateQueries({ queryKey: ['launchpad'] });
        });
      },
    });

    // Listen to SwapExecuted events
    const unwatchSwap = publicClient.watchContractEvent({
      address: validLaunchpadAddresses,
      abi: LAUNCHPAD_FACTORY_ABI,
      eventName: 'SwapExecuted',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { projectId, trader, amountIn, amountOut } = log.args;
          
          if (connectedAddress && trader?.toLowerCase() === connectedAddress.toLowerCase()) {
            toast.success(`Swap completed!`, {
              description: `Swapped ${formatEther(amountIn)} → ${formatEther(amountOut)}`,
            });
          }

          queryClient.invalidateQueries({ queryKey: ['launchpad', 'project', Number(projectId)] });
        });
      },
    });

    // Listen to PresaleStarted events
    const unwatchPresaleStarted = publicClient.watchContractEvent({
      address: validLaunchpadAddresses,
      abi: LAUNCHPAD_FACTORY_ABI,
      eventName: 'PresaleStarted',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { projectId } = log.args;
          
          toast.info(`Presale started for project #${projectId}!`);

          queryClient.invalidateQueries({ queryKey: ['launchpad', 'project', Number(projectId)] });
        });
      },
    });

    return () => {
      unwatchProjectCreated();
      unwatchContribution();
      unwatchTokensClaimed();
      unwatchRefund();
      unwatchProjectLaunched();
      unwatchSwap();
      unwatchPresaleStarted();
    };
  }, [publicClient, connectedAddress, queryClient, enabled, currentChainId]);
}
