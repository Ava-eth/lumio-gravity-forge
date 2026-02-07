import { createClient } from '@supabase/supabase-js';
import { createPublicClient, http, formatEther } from 'viem';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

const publicClient = createPublicClient({
  chain: { id: 1625, name: 'Gravity', rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } }, nativeCurrency: { name: 'G', symbol: 'G', decimals: 18 } },
  transport: http('https://rpc.gravity.xyz'),
});

const OPEN_MARKET_V2 = '0x041e455Ab27EDc47b46592dBCEF4f43415029daD';

const collectionAddress = '0x34018c5538c148166d106fd702526cd255081480';

console.log('=== CHECKING FUGLYS COLLECTION TYPE ===\n');
console.log('Collection:', collectionAddress);

const { data, error } = await supabase
  .from('marketplace_collections')
  .select('*')
  .eq('collection_address', collectionAddress.toLowerCase())
  .single();

if (error) {
  console.log('\n❌ Error fetching collection:', error.message);
  console.log('\nThis might mean the collection is not in the database yet.');
} else {
  console.log('\n✅ Collection found in database:');
  console.log(JSON.stringify(data, null, 2));
  console.log('\n=== KEY DETECTION LOGIC ===');
  console.log('collection_type:', data.collection_type);
  console.log('');
  
  if (data.collection_type === 'lumio_factory') {
    console.log('⚠️  PROBLEM FOUND!');
    console.log('This collection is marked as "lumio_factory" but it\'s an external collection!');
    console.log('');
    console.log('This means:');
    console.log('- InstantSellCard uses Marketplace V2 for offers (WRONG)');  
    console.log('- Should use Open Market V2 for offers (CORRECT)');
    console.log('');
    console.log('FIX: Update collection_type to "external"');
  } else {
    console.log('✅ collection_type is "' + data.collection_type + '" (correct for external collection)');
    console.log('');
    console.log('The UI should be using Open Market V2 for offers.');
  }
}

// Also check if there's any stale offer data
console.log('\n=== CHECKING FOR STALE OFFER DATA ===');

// Check collection_offers table
const { data: offerData, error: offerError } = await supabase
  .from('collection_offers')
  .select('*')
  .eq('collection_address', collectionAddress.toLowerCase());

if (offerError) {
  console.log('collection_offers table error:', offerError.message);
} else if (offerData && offerData.length > 0) {
  console.log('\nFound', offerData.length, 'records in collection_offers:');
  offerData.forEach(o => {
    console.log('\n  Full record:', JSON.stringify(o, null, 4));
  });
} else {
  console.log('No records in collection_offers table for this collection.');
}

// Also check if there are any offers in marketplace_items
console.log('\n=== CHECKING marketplace_items FOR OFFERS ===');
const { data: mpItems, error: mpError } = await supabase
  .from('marketplace_items')
  .select('*')
  .eq('collection_address', collectionAddress.toLowerCase());

if (mpError) {
  console.log('marketplace_items error:', mpError.message);
} else if (mpItems && mpItems.length > 0) {
  console.log('Found', mpItems.length, 'marketplace_items:');
  mpItems.forEach(i => console.log('  -', JSON.stringify(i)));
} else {
  console.log('No records in marketplace_items.');
}

// Check external_marketplace_items
console.log('\n=== CHECKING external_marketplace_items ===');
const { data: extItems, error: extError } = await supabase
  .from('external_marketplace_items')
  .select('*')
  .eq('collection_address', collectionAddress.toLowerCase());

if (extError) {
  console.log('external_marketplace_items error:', extError.message);
} else if (extItems && extItems.length > 0) {
  console.log('Found', extItems.length, 'external_marketplace_items:');
  extItems.forEach(i => console.log('  -', JSON.stringify(i)));
} else {
  console.log('No records in external_marketplace_items.');
}

// CHECK BLOCKCHAIN FOR ACTUAL OFFERS
console.log('\n=== CHECKING BLOCKCHAIN FOR COLLECTION OFFERS ===');

const getCollectionOfferByIdAbi = [{
  inputs: [{ name: 'offerId', type: 'uint256' }],
  name: 'getCollectionOfferById',
  outputs: [{
    components: [
      { name: 'collection', type: 'address' },
      { name: 'offeror', type: 'address' },
      { name: 'offerPrice', type: 'uint256' },
      { name: 'payToken', type: 'address' },
      { name: 'quantity', type: 'uint256' },
      { name: 'expiresAt', type: 'uint256' },
      { name: 'active', type: 'bool' }
    ],
    type: 'tuple'
  }],
  stateMutability: 'view',
  type: 'function'
}];

const nextOfferIdAbi = [{
  inputs: [],
  name: 'nextCollectionOfferId',
  outputs: [{ name: '', type: 'uint256' }],
  stateMutability: 'view',
  type: 'function'
}];

try {
  const nextOfferId = await publicClient.readContract({
    address: OPEN_MARKET_V2,
    abi: nextOfferIdAbi,
    functionName: 'nextCollectionOfferId',
  });
  
  console.log('Next Collection Offer ID:', nextOfferId.toString());
  
  if (nextOfferId > 0n) {
    console.log('\nScanning all collection offers...');
    const normalizedAddr = collectionAddress.toLowerCase();
    let foundOffers = [];
    
    for (let i = 1; i < Number(nextOfferId); i++) {
      try {
        const offer = await publicClient.readContract({
          address: OPEN_MARKET_V2,
          abi: getCollectionOfferByIdAbi,
          functionName: 'getCollectionOfferById',
          args: [BigInt(i)],
        });
        
        if (offer.collection.toLowerCase() === normalizedAddr) {
          const isExpired = Number(offer.expiresAt) * 1000 < Date.now();
          foundOffers.push({
            offerId: i,
            collection: offer.collection,
            offeror: offer.offeror,
            offerPrice: formatEther(offer.offerPrice) + ' G',
            quantity: offer.quantity.toString(),
            expiresAt: new Date(Number(offer.expiresAt) * 1000).toISOString(),
            active: offer.active,
            isExpired,
          });
          
          console.log(`\n  Offer #${i}:`);
          console.log('    Collection (stored):', offer.collection);
          console.log('    Collection (input):', collectionAddress);
          console.log('    Match:', offer.collection.toLowerCase() === collectionAddress.toLowerCase() ? '✅' : '❌');
          console.log('    Offeror:', offer.offeror);
          console.log('    Price:', formatEther(offer.offerPrice), 'G');
          console.log('    Quantity:', offer.quantity.toString());
          console.log('    Expires:', new Date(Number(offer.expiresAt) * 1000).toISOString());
          console.log('    Active:', offer.active);
          console.log('    Expired:', isExpired);
          
          if (offer.active && !isExpired) {
            console.log('    ✅ THIS OFFER SHOULD BE VISIBLE IN UI');
          }
        }
      } catch (e) {
        // Offer may not exist
      }
    }
    
    if (foundOffers.length === 0) {
      console.log('\n❌ No collection offers found on-chain for this collection');
    } else {
      const activeOffers = foundOffers.filter(o => o.active && !o.isExpired);
      console.log(`\n=== SUMMARY ===`);
      console.log('Total offers for this collection:', foundOffers.length);
      console.log('Active & not expired:', activeOffers.length);
      
      if (activeOffers.length > 0) {
        const bestOffer = activeOffers.sort((a, b) => 
          parseFloat(b.offerPrice) - parseFloat(a.offerPrice)
        )[0];
        console.log('Best offer:', bestOffer?.offerPrice);
      }
    }
  }
} catch (e) {
  console.log('Error checking blockchain:', e.message);
}

// CHECK COLLECTION BLACKLIST STATUS
// Check all offer IDs 1-6 individually
console.log('\n=== CHECKING ALL OFFER IDs DIRECTLY ===');

for (let i = 1; i <= 6; i++) {
  try {
    const offer = await publicClient.readContract({
      address: OPEN_MARKET_V2,
      abi: getCollectionOfferByIdAbi,
      functionName: 'getCollectionOfferById',
      args: [BigInt(i)],
    });
    
    console.log(`Offer #${i}: exists, collection=${offer.collection}, active=${offer.active}, qty=${offer.quantity}`);
  } catch (e) {
    console.log(`Offer #${i}: NOT FOUND or ERROR - ${e.message?.substring(0, 50)}`);
  }
}

console.log('\n=== CHECKING COLLECTION BLACKLIST ===');

const blacklistedAbi = [{
  inputs: [{ name: '', type: 'address' }],
  name: 'blacklistedCollections',
  outputs: [{ name: '', type: 'bool' }],
  stateMutability: 'view',
  type: 'function'
}];

try {
  const isBlacklisted = await publicClient.readContract({
    address: OPEN_MARKET_V2,
    abi: blacklistedAbi,
    functionName: 'blacklistedCollections',
    args: [collectionAddress],
  });
  
  if (isBlacklisted) {
    console.log('❌ Collection is BLACKLISTED on Open Market V2!');
    console.log('This would prevent accepting collection offers.');
  } else {
    console.log('✅ Collection is NOT blacklisted');
  }
} catch (e) {
  console.log('Could not check blacklist:', e.message);
}

// CHECK CONTRACT PAUSED STATUS
console.log('\n=== CHECKING CONTRACT PAUSE STATUS ===');

const pausedAbi = [{
  inputs: [],
  name: 'paused',
  outputs: [{ name: '', type: 'bool' }],
  stateMutability: 'view',
  type: 'function'
}];

try {
  const isPaused = await publicClient.readContract({
    address: OPEN_MARKET_V2,
    abi: pausedAbi,
    functionName: 'paused',
  });
  
  if (isPaused) {
    console.log('❌ Contract is PAUSED!');
    console.log('This would prevent accepting collection offers.');
  } else {
    console.log('✅ Contract is NOT paused');
  }
} catch (e) {
  console.log('Could not check pause state:', e.message);
}

// CHECK CONTRACT BALANCE VS OFFER REQUIREMENTS
console.log('\n=== CHECKING CONTRACT BALANCE VS ACTIVE OFFERS ===');

try {
  const contractBalance = await publicClient.getBalance({ address: OPEN_MARKET_V2 });
  console.log('Contract Balance:', formatEther(contractBalance), 'G');
  
  // Check if best offer can be fulfilled
  const offer6 = await publicClient.readContract({
    address: OPEN_MARKET_V2,
    abi: getCollectionOfferByIdAbi,
    functionName: 'getCollectionOfferById',
    args: [6n],
  });
  
  if (offer6.active && offer6.collection.toLowerCase() === collectionAddress.toLowerCase()) {
    console.log('\nBest Offer #6:');
    console.log('  Price:', formatEther(offer6.offerPrice), 'G');
    console.log('  Quantity:', offer6.quantity.toString());
    console.log('  Total Required:', formatEther(offer6.offerPrice * offer6.quantity), 'G');
    
    if (contractBalance >= offer6.offerPrice) {
      console.log('  ✅ Contract CAN fulfill this offer');
    } else {
      console.log('  ❌ INSUFFICIENT BALANCE!');
      console.log('     Required:', formatEther(offer6.offerPrice), 'G');
      console.log('     Available:', formatEther(contractBalance), 'G');
      console.log('     Shortfall:', formatEther(offer6.offerPrice - contractBalance), 'G');
      console.log('');
      console.log('  ⚠️  This offer CANNOT be accepted until the contract has more funds!');
      console.log('     The offeror\'s escrowed funds may have been drained or there\'s a bug.');
    }
  }
} catch (e) {
  console.log('Error checking balance:', e.message);
}

console.log('\n=== DONE ===');

console.log('\n=== DONE ===');
