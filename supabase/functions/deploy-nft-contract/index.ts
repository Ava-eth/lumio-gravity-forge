import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// NFT Contract Template
const NFT_CONTRACT_TEMPLATE = `
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";
import "@openzeppelin/contracts/interfaces/IERC2981.sol";

contract {{CONTRACT_NAME}} is ERC721, ERC721URIStorage, Ownable, IERC2981 {
    using Counters for Counters.Counter;
    
    Counters.Counter private _tokenIds;
    
    uint256 public constant MAX_SUPPLY = {{MAX_SUPPLY}};
    uint256 public constant MINT_PRICE = {{MINT_PRICE}} ether;
    uint256 public constant ROYALTY_FEE = {{ROYALTY_FEE}}; // basis points (e.g., 500 = 5%)
    
    address public royaltyRecipient;
    bool public mintEnabled = true;
    
    event NFTMinted(address indexed to, uint256 indexed tokenId, string tokenURI);
    event BatchMinted(address indexed to, uint256 startTokenId, uint256 amount);
    
    constructor(address _royaltyRecipient) ERC721("{{COLLECTION_NAME}}", "{{SYMBOL}}") {
        royaltyRecipient = _royaltyRecipient;
    }
    
    function mint(address to, string memory tokenURI) public payable returns (uint256) {
        require(mintEnabled, "Minting is disabled");
        require(_tokenIds.current() < MAX_SUPPLY, "Max supply reached");
        require(msg.value >= MINT_PRICE, "Insufficient payment");
        
        _tokenIds.increment();
        uint256 newTokenId = _tokenIds.current();
        
        _safeMint(to, newTokenId);
        // Store only filename with .json extension so tokenURI() = baseURI + "1.json"
        _setTokenURI(newTokenId, string(abi.encodePacked(Strings.toString(newTokenId), ".json")));
        
        emit NFTMinted(to, newTokenId, tokenURI);
        return newTokenId;
    }
    
    function batchMint(address to, uint256 amount, string memory baseURI) public payable returns (uint256[] memory) {
        require(mintEnabled, "Minting is disabled");
        require(amount > 0 && amount <= 10, "Invalid amount");
        require(_tokenIds.current() + amount <= MAX_SUPPLY, "Would exceed max supply");
        require(msg.value >= MINT_PRICE * amount, "Insufficient payment");
        
        uint256[] memory tokenIds = new uint256[](amount);
        uint256 startTokenId = _tokenIds.current() + 1;
        
        for (uint256 i = 0; i < amount; i++) {
            _tokenIds.increment();
            uint256 newTokenId = _tokenIds.current();
            tokenIds[i] = newTokenId;
            
            _safeMint(to, newTokenId);
            // Store only the filename (e.g., "1.json") so tokenURI() becomes baseURI + "1.json"
            _setTokenURI(newTokenId, string(abi.encodePacked(Strings.toString(newTokenId), ".json")));
        }
        
        emit BatchMinted(to, startTokenId, amount);
        return tokenIds;
    }
    
    function totalSupply() public view returns (uint256) {
        return _tokenIds.current();
    }
    
    function setMintEnabled(bool enabled) public onlyOwner {
        mintEnabled = enabled;
    }
    
    function withdraw() public onlyOwner {
        uint256 balance = address(this).balance;
        payable(owner()).transfer(balance);
    }
    
    // Royalty implementation
    function royaltyInfo(uint256, uint256 salePrice) external view override returns (address, uint256) {
        uint256 royaltyAmount = (salePrice * ROYALTY_FEE) / 10000;
        return (royaltyRecipient, royaltyAmount);
    }
    
    function supportsInterface(bytes4 interfaceId) public view virtual override(ERC721, ERC721URIStorage, IERC165) returns (bool) {
        return interfaceId == type(IERC2981).interfaceId || super.supportsInterface(interfaceId);
    }
    
    function _burn(uint256 tokenId) internal override(ERC721, ERC721URIStorage) {
        super._burn(tokenId);
    }
    
    function tokenURI(uint256 tokenId) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }
}
`;

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { 
        status: 405, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }

  try {
    console.log('Supabase URL:', Deno.env.get('SUPABASE_URL'));
    console.log('Service Role Key exists:', !!Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
    
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { 
      name, 
      symbol, 
      description, 
      maxSupply, 
      mintPrice, 
      royaltyFee, 
      deployerAddress 
    } = await req.json();

    console.log('Deploying NFT contract:', { name, symbol, maxSupply, mintPrice, royaltyFee });

    // Validate inputs
    if (!name || !symbol || !deployerAddress || !maxSupply || !mintPrice || !royaltyFee) {
      console.error('Missing required fields:', { name, symbol, deployerAddress, maxSupply, mintPrice, royaltyFee });
      throw new Error('Missing required fields');
    }

    // Validate wallet address format
    if (!deployerAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
      throw new Error('Invalid wallet address format');
    }

    // Generate contract code
    const contractCode = NFT_CONTRACT_TEMPLATE
      .replace(/{{CONTRACT_NAME}}/g, symbol + 'NFT')
      .replace(/{{COLLECTION_NAME}}/g, name)
      .replace(/{{SYMBOL}}/g, symbol)
      .replace(/{{MAX_SUPPLY}}/g, maxSupply.toString())
      .replace(/{{MINT_PRICE}}/g, (parseFloat(mintPrice) * 1e18).toString()) // Convert to wei
      .replace(/{{ROYALTY_FEE}}/g, royaltyFee.toString());

    // For demo purposes, we'll simulate contract deployment
    // In production, you would use a proper deployment service or blockchain client
    
    // Simulate deployment delay
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Generate a mock contract address (in production, this would come from actual deployment)
    const contractAddress = '0x' + Array.from(crypto.getRandomValues(new Uint8Array(20)))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    
    const txHash = '0x' + Array.from(crypto.getRandomValues(new Uint8Array(32)))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    console.log('Generated contract address:', contractAddress);
    console.log('Generated tx hash:', txHash);

    // Get user ID from wallet address
    const { data: userData, error: userError } = await supabaseClient
      .from('users')
      .select('id')
      .eq('wallet_address', deployerAddress)
      .single();

    if (userError) {
      console.error('User lookup error:', userError);
      throw new Error('User not found');
    }

    // Store contract in database
    const { error: contractError } = await supabaseClient
      .from('user_contracts')
      .insert({
        user_id: userData.id,
        contract_address: contractAddress,
        contract_name: name,
        contract_symbol: symbol,
        max_supply: maxSupply,
        mint_price: parseFloat(mintPrice),
        royalty_fee: royaltyFee,
        deployment_tx_hash: txHash,
        is_verified: true // Auto-verify for demo
      });

    if (contractError) {
      console.error('Contract storage error details:', contractError);
      throw new Error(`Failed to store contract data: ${contractError.message}`);
    }

    console.log('Contract deployed successfully:', contractAddress);

    return new Response(
      JSON.stringify({
        success: true,
        contractAddress,
        transactionHash: txHash,
        contractCode
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error: any) {
    console.error('Contract deployment error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    
    return new Response(
      JSON.stringify({ 
        error: error.message || 'Contract deployment failed',
        details: error.stack || 'No additional details'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});