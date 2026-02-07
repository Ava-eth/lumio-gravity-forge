/**
 * Check collection offers for a specific collection
 * Checks both Marketplace V2 (Lumio Factory) and Open Market V2 (External NFTs)
 */

import { createPublicClient, http, parseAbiItem, formatEther } from 'viem';

const COLLECTION = '0x34018c5538c148166d106fd702526cd255081480';
const MARKETPLACE_V2_ADDRESS = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';
const OPEN_MARKET_V2_ADDRESS = '0x041e455Ab27EDc47b46592dBCEF4f43415029daD';

const gravityChain = {
  id: 1625,
  name: 'Gravity',
  rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } },
};

const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http(gravityChain.rpcUrls.default.http[0]),
});

const MARKETPLACE_ABI = [
  {
    inputs: [{ name: "collection", type: "address" }],
    name: "allowedCollections",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function"
  },
  {
    inputs: [{ name: "collection", type: "address" }],
    name: "getCollectionOffers",
    outputs: [{ 
      components: [
        { name: "collection", type: "address" },
        { name: "offeror", type: "address" },
        { name: "offerPrice", type: "uint256" },
        { name: "quantity", type: "uint256" },
        { name: "expiryTime", type: "uint256" },
        { name: "active", type: "bool" }
      ],
      type: "tuple[]" 
    }],
    stateMutability: "view",
    type: "function"
  }
];

async function main() {
  console.log('🔍 Checking collection offers for:', COLLECTION);
  console.log('');

  // 1. Check if collection is allowed
  console.log('1️⃣ Checking if collection is allowed on Marketplace V2...');
  try {
    const isAllowed = await publicClient.readContract({
      address: MARKETPLACE_V2_ADDRESS,
      abi: MARKETPLACE_ABI,
      functionName: 'allowedCollections',
      args: [COLLECTION],
    });
    console.log(`   Allowed: ${isAllowed}`);
    if (!isAllowed) {
      console.log('   ❌ PROBLEM: Collection is NOT allowed on Marketplace V2!');
      console.log('   Users cannot accept collection offers because the contract rejects non-whitelisted collections.');
      console.log('   Solution: Call addFactory(factoryAddress) where the collection was deployed from.');
    }
  } catch (error) {
    console.log(`   Error checking: ${error.message}`);
  }

  // 2. Get collection offers
  console.log('\n2️⃣ Fetching collection offers...');
  try {
    const offers = await publicClient.readContract({
      address: MARKETPLACE_V2_ADDRESS,
      abi: MARKETPLACE_ABI,
      functionName: 'getCollectionOffers',
      args: [COLLECTION],
    });

    console.log(`   Found ${offers.length} collection offers\n`);

    const now = BigInt(Math.floor(Date.now() / 1000));

    for (let i = 0; i < offers.length; i++) {
      const offer = offers[i];
      const isExpired = now > offer.expiryTime;
      const expiryDate = new Date(Number(offer.expiryTime) * 1000);

      console.log(`   📌 Offer Index: ${i}`);
      console.log(`      Offeror: ${offer.offeror}`);
      console.log(`      Price: ${formatEther(offer.offerPrice)} G`);
      console.log(`      Quantity: ${offer.quantity}`);
      console.log(`      Active: ${offer.active}`);
      console.log(`      Expiry: ${expiryDate.toISOString()}`);
      console.log(`      Is Expired: ${isExpired}`);

      if (!offer.active) {
        console.log(`      ⚠️  INACTIVE - Cannot accept`);
      } else if (isExpired) {
        console.log(`      ⚠️  EXPIRED - Cannot accept`);
      } else if (offer.quantity === 0n) {
        console.log(`      ⚠️  NO QUANTITY LEFT - Cannot accept`);
      } else {
        console.log(`      ✅ VALID - Can be accepted`);
      }
      console.log('');
    }
  } catch (error) {
    console.log(`   Error fetching offers: ${error.message}`);
  }

  // 3. Check CollectionOfferMade events
  console.log('\n3️⃣ Fetching CollectionOfferMade events...');
  try {
    const events = await publicClient.getLogs({
      address: MARKETPLACE_V2_ADDRESS,
      event: parseAbiItem('event CollectionOfferMade(address indexed collection, address indexed offeror, uint256 amount, uint256 quantity, uint256 expiryTime)'),
      args: { collection: COLLECTION },
      fromBlock: BigInt(0),
      toBlock: 'latest',
    });

    console.log(`   Found ${events.length} CollectionOfferMade events`);
    for (const ev of events) {
      console.log(`   - Offeror: ${ev.args.offeror}, Amount: ${formatEther(ev.args.amount)} G, Qty: ${ev.args.quantity}`);
      console.log(`     Tx: ${ev.transactionHash}`);
    }
  } catch (error) {
    console.log(`   Error: ${error.message}`);
  }

  // 4. Check which factory the collection is from
  console.log('\n4️⃣ Checking collection factory...');
  let isExternalCollection = false;
  try {
    const factoryAbi = [{
      inputs: [],
      name: "factory",
      outputs: [{ type: "address" }],
      stateMutability: "view",
      type: "function"
    }];

    const factory = await publicClient.readContract({
      address: COLLECTION,
      abi: factoryAbi,
      functionName: 'factory',
    });
    console.log(`   Factory: ${factory}`);

    // Check if factory is added
    const isFactoryAllowed = await publicClient.readContract({
      address: MARKETPLACE_V2_ADDRESS,
      abi: [{
        inputs: [{ name: "factory", type: "address" }],
        name: "allowedFactories",
        outputs: [{ type: "bool" }],
        stateMutability: "view",
        type: "function"
      }],
      functionName: 'allowedFactories',
      args: [factory],
    });
    console.log(`   Factory allowed: ${isFactoryAllowed}`);

    if (!isFactoryAllowed) {
      console.log('   ❌ PROBLEM: Factory is NOT whitelisted!');
    }
  } catch (error) {
    console.log(`   No factory() function - this is likely an EXTERNAL collection`);
    isExternalCollection = true;
  }

  // 5. Check Open Market V2 for external collection offers
  if (isExternalCollection) {
    console.log('\n5️⃣ Checking Open Market V2 (for external collections)...');
    
    // Check CollectionOfferCreated events
    try {
      const events = await publicClient.getLogs({
        address: OPEN_MARKET_V2_ADDRESS,
        event: parseAbiItem('event CollectionOfferCreated(uint256 indexed offerId, address indexed collection, address indexed buyer, uint256 pricePerToken, uint256 quantity, uint256 expiresAt)'),
        args: { collection: COLLECTION },
        fromBlock: BigInt(0),
        toBlock: 'latest',
      });

      console.log(`   Found ${events.length} CollectionOfferCreated events`);
      for (const ev of events) {
        console.log(`   - Offer ID: ${ev.args.offerId}, Buyer: ${ev.args.buyer}`);
        console.log(`     Price: ${formatEther(ev.args.pricePerToken)} G, Qty: ${ev.args.quantity}`);
        console.log(`     Expires: ${new Date(Number(ev.args.expiresAt) * 1000).toISOString()}`);
        console.log(`     Tx: ${ev.transactionHash}`);
        
        // Check if offer is still active
        try {
          const offerAbi = [{
            inputs: [{ name: "", type: "uint256" }],
            name: "collectionOffers",
            outputs: [
              { name: "collection", type: "address" },
              { name: "buyer", type: "address" },
              { name: "pricePerToken", type: "uint256" },
              { name: "quantity", type: "uint256" },
              { name: "expiresAt", type: "uint256" },
              { name: "fulfilled", type: "uint256" },
              { name: "canceled", type: "bool" }
            ],
            stateMutability: "view",
            type: "function"
          }];

          const offer = await publicClient.readContract({
            address: OPEN_MARKET_V2_ADDRESS,
            abi: offerAbi,
            functionName: 'collectionOffers',
            args: [ev.args.offerId],
          });

          const now = BigInt(Math.floor(Date.now() / 1000));
          const isExpired = now > offer[4]; // expiresAt
          const remaining = offer[3] - offer[5]; // quantity - fulfilled

          console.log(`     Current state:`);
          console.log(`       Quantity remaining: ${remaining}`);
          console.log(`       Fulfilled: ${offer[5]}`);
          console.log(`       Canceled: ${offer[6]}`);
          console.log(`       Expired: ${isExpired}`);
          
          if (offer[6]) {
            console.log(`       ⚠️ CANCELLED`);
          } else if (isExpired) {
            console.log(`       ⚠️ EXPIRED`);
          } else if (remaining > 0n) {
            console.log(`       ✅ ACTIVE - Can be accepted`);
          } else {
            console.log(`       ⚠️ FULLY FULFILLED`);
          }
        } catch (err) {
          console.log(`     Error reading offer state: ${err.message}`);
        }
        console.log('');
      }

      if (events.length === 0) {
        console.log('   ℹ️  No collection offers found for this external collection on Open Market V2');
      }
    } catch (error) {
      console.log(`   Error: ${error.message}`);
    }
  }

  // 6. Check item-level offers on Open Market V1 and V2
  console.log('\n6️⃣ Checking item offers on Open Market...');
  const OPEN_MARKET_V1_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
  
  // First get all listings for this collection
  console.log('   6a. Finding listings for this collection...');
  try {
    const listEvents = await publicClient.getLogs({
      address: OPEN_MARKET_V1_ADDRESS,
      event: parseAbiItem('event ListingCreated(uint256 indexed listId, address indexed seller, address indexed token, uint256 tokenId, uint256 pricePerUnit, address payToken, uint256 amount, uint256 expiresAt)'),
      args: { token: COLLECTION },
      fromBlock: BigInt(0),
      toBlock: 'latest',
    });

    console.log(`   Found ${listEvents.length} ListingCreated events for this collection`);
    
    // Check item offers for each listing
    for (const listing of listEvents) {
      const listId = listing.args.listId;
      console.log(`\n   Listing ID ${listId}: Token #${listing.args.tokenId}`);
      
      // Check for offers on this listing
      const offerEvents = await publicClient.getLogs({
        address: OPEN_MARKET_V1_ADDRESS,
        event: parseAbiItem('event OfferCreated(uint256 indexed listId, uint256 indexed offerId, address indexed buyer, uint256 amount, address payToken, uint256 quantity)'),
        args: { listId: listId },
        fromBlock: BigInt(0),
        toBlock: 'latest',
      });
      
      console.log(`     Item offers: ${offerEvents.length}`);
      for (const offer of offerEvents) {
        console.log(`       - Offer ID ${offer.args.offerId}: ${formatEther(offer.args.amount)} G from ${offer.args.buyer}`);
      }
    }
  } catch (error) {
    console.log(`   Error: ${error.message}`);
  }

  // Also check Open Market V2 listings (it may have different listings)
  console.log('\n   6b. Checking Open Market V2 listings...');
  try {
    const v2ListEvents = await publicClient.getLogs({
      address: OPEN_MARKET_V2_ADDRESS,
      event: parseAbiItem('event ListingCreated(uint256 indexed listId, address indexed seller, address indexed token, uint256 tokenId, uint256 pricePerUnit, address payToken, uint256 amount, uint256 expiresAt)'),
      args: { token: COLLECTION },
      fromBlock: BigInt(0),
      toBlock: 'latest',
    });

    console.log(`   Found ${v2ListEvents.length} V2 listings for this collection`);
    
    for (const listing of v2ListEvents) {
      console.log(`     Listing ID ${listing.args.listId}: Token #${listing.args.tokenId}, ${formatEther(listing.args.pricePerUnit)} G`);
    }
  } catch (error) {
    console.log(`   Error: ${error.message}`);
  }

  // 7. Check Supabase for recorded offers
  console.log('\n7️⃣ Checking Supabase collection_offers table...');
  try {
    const { createClient } = await import('@supabase/supabase-js');
    const supabase = createClient(
      'https://esmvemyrqjnzpybnnlux.supabase.co',
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVzbXZlbXlycWpuenB5Ym5ubHV4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzY0MTMzNjgsImV4cCI6MjA1MTk4OTM2OH0.CnSJrP_5KNqhMqC5CoXDmVqlJxV3KR8hMRaKhCF5FMc'
    );

    const { data, error } = await supabase
      .from('collection_offers')
      .select('*')
      .ilike('collection_address', COLLECTION);

    if (error) {
      console.log(`   Error: ${error.message}`);
    } else {
      console.log(`   Found ${data?.length || 0} offers in Supabase`);
      for (const offer of (data || [])) {
        console.log(`   - ID: ${offer.id}`);
        console.log(`     Offer Index: ${offer.offer_index}`);
        console.log(`     Price: ${offer.offer_price} G`);
        console.log(`     Quantity: ${offer.quantity}`);
        console.log(`     Active: ${offer.is_active}`);
        console.log(`     Marketplace: ${offer.marketplace_type}`);
        console.log('');
      }
    }

    // Check marketplace_collections for this collection
    console.log('\n8️⃣ Checking marketplace_collections table...');
    const { data: mcData, error: mcError } = await supabase
      .from('marketplace_collections')
      .select('*')
      .ilike('collection_address', COLLECTION)
      .single();

    if (mcError) {
      console.log(`   Error: ${mcError.message}`);
    } else if (mcData) {
      console.log(`   Collection found:`);
      console.log(`     Name: ${mcData.collection_name}`);
      console.log(`     Type: ${mcData.collection_type}`);
      console.log(`     Floor: ${mcData.floor_price}`);
      console.log(`     Is Verified: ${mcData.is_verified}`);
    } else {
      console.log(`   Collection not found in marketplace_collections`);
    }

    // Check user_contracts for this collection (Lumio Factory)
    console.log('\n9️⃣ Checking user_contracts table...');
    const { data: ucData, error: ucError } = await supabase
      .from('user_contracts')
      .select('*')
      .ilike('contract_address', COLLECTION)
      .single();

    if (ucError) {
      console.log(`   Not found: ${ucError.message}`);
    } else if (ucData) {
      console.log(`   ✅ Found in user_contracts (Lumio Factory collection)!`);
      console.log(`     Name: ${ucData.contract_name}`);
      console.log(`     Factory Version: ${ucData.factory_version}`);
      console.log(`     Is Verified: ${ucData.is_verified}`);
    }
  } catch (error) {
    console.log(`   Error: ${error.message}`);
  }

  console.log('\n═════════════════════════════════════════');
  console.log('Done!');
}

main().catch(console.error);
