import fetch from 'node-fetch';

async function scrapeOKXCollections() {
  const url = 'https://www.okx.com/api/v5/explorer/blockchain/token-list';
  
  try {
    console.log('Fetching NFT collections from OKX...\n');
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      body: JSON.stringify({
        chainIndex: '1625', // Gravity chain ID
        tokenType: 'nft',
        page: '1',
        limit: '100'
      })
    });

    const data = await response.json();
    
    if (data.code === '0' && data.data && data.data.tokenList) {
      const collections = data.data.tokenList;
      
      console.log(`Found ${collections.length} NFT collections:\n`);
      
      // Format for the hardcoded array
      console.log('// Copy these into KNOWN_GRAVITY_CONTRACTS array:');
      collections.forEach(collection => {
        const address = collection.token?.toLowerCase() || '';
        const name = collection.tokenContractName || 'Unknown';
        console.log(`  '${address}', // ${name}`);
      });
      
      console.log(`\n\nTotal collections: ${collections.length}`);
    } else {
      console.error('Unexpected API response:', data);
    }
  } catch (error) {
    console.error('Error fetching collections:', error.message);
    console.log('\nTrying alternative approach...\n');
    
    // Try the explorer API endpoint
    try {
      const explorerUrl = 'https://web3.okx.com/api/v1/polyhedra/explorer/nft/token-list';
      const response2 = await fetch(explorerUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chainShortName: 'gravity-alpha',
          page: 1,
          limit: 100
        })
      });
      
      const data2 = await response2.json();
      console.log('Alternative API response:', JSON.stringify(data2, null, 2));
    } catch (err) {
      console.error('Alternative approach failed:', err.message);
    }
  }
}

scrapeOKXCollections();
