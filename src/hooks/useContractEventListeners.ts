import { useEffect } from 'react';
import { usePublicClient } from 'wagmi';
import { parseAbiItem } from 'viem';
import { useActivityRecorder } from './useActivityRecorder';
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
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { collection, tokenId, seller, price } = log.args;
          
          activityRecorder.recordList({
            collection_address: collection,
            token_id: Number(tokenId),
            price: Number(price) / 1e18,
            transaction_hash: log.transactionHash,
          });

          toast.info('NFT listed on marketplace');
        });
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
          
          // Get seller from listing to record complete activity
          try {
            const listing: any = await publicClient.readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: 'listings',
              args: [collection, tokenId],
            } as any);
            
            const seller = listing?.seller || '0x0000000000000000000000000000000000000000';
            const priceInG = Number(price) / 1e18;
            
            // Record sale activity for seller
            activityRecorder.recordSale({
              collection_address: collection,
              token_id: Number(tokenId),
              price: priceInG,
              buyer_address: buyer,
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
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { collection, tokenId } = log.args;
          
          activityRecorder.recordDelist({
            collection_address: collection,
            token_id: Number(tokenId),
            transaction_hash: log.transactionHash,
          });

          toast.info('NFT delisted from marketplace');
        });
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
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { collection, tokenId, minBid } = log.args;
          
          activityRecorder.recordList({
            collection_address: collection,
            token_id: Number(tokenId),
            price: Number(minBid) / 1e18,
            transaction_hash: log.transactionHash,
          });

          toast.info('Auction created successfully!');
        });
      },
    });

    // Listen to Marketplace - BidPlaced events
    const unwatchBidPlaced = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'BidPlaced',
      onLogs: (logs) => {
        logs.forEach((log: any) => {
          const { collection, tokenId, bidder, bid } = log.args;
          toast.info(`New bid placed: ${Number(bid) / 1e18} G`);
        });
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
            // Get seller from auction to record complete activity
            try {
              const auction: any = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                abi: MARKETPLACE_ABI,
                functionName: 'auctions',
                args: [collection, tokenId],
              } as any);
              
              const seller = auction?.seller || '0x0000000000000000000000000000000000000000';
              const priceInG = Number(amount) / 1e18;
              
              // Record sale activity for seller
              activityRecorder.recordSale({
                collection_address: collection,
                token_id: Number(tokenId),
                price: priceInG,
                buyer_address: winner,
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
              
              // Record auction_completed activity (for tracking auctions won)
              await supabase.from('activities').insert({
                activity_type: 'auction_completed',
                from_address: seller.toLowerCase(),
                to_address: winner.toLowerCase(),
                buyer_address: winner.toLowerCase(),
                seller_address: seller.toLowerCase(),
                collection_address: collection.toLowerCase(),
                token_id: Number(tokenId),
                price: priceInG,
                currency: 'G',
                transaction_hash: log.transactionHash,
              });
              
              toast.success('Auction ended - NFT sold!');
            } catch (error) {
              console.error('Error recording auction end activity:', error);
              toast.success('Auction ended - NFT sold!');
            }
          } else {
            toast.info('Auction ended with no winner');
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
