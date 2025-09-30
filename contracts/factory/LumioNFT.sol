// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Royalty.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title LumioNFT
 * @dev NFT contract with built-in royalties, minting controls, and batch operations
 */
contract LumioNFT is ERC721, ERC721URIStorage, ERC721Royalty, Ownable {
    using Counters for Counters.Counter;
    
    Counters.Counter private _tokenIdCounter;
    
    // Contract configuration
    uint256 public immutable maxSupply;
    uint256 public mintPrice;
    bool public mintEnabled = true;
    
    // Stats
    uint256 public totalMinted;
    
    // Events
    event NFTMinted(address indexed to, uint256 indexed tokenId, string tokenURI);
    event BatchMinted(address indexed to, uint256 startTokenId, uint256 amount);
    event MintStateChanged(bool enabled);
    event MintPriceUpdated(uint256 newPrice);
    
    constructor(
        string memory name,
        string memory symbol,
        uint256 _maxSupply,
        uint256 _mintPrice,
        address _royaltyRecipient,
        uint96 _royaltyFee
    ) ERC721(name, symbol) {
        require(_maxSupply > 0, "Max supply must be greater than 0");
        require(_maxSupply <= 1000000, "Max supply cannot exceed 1,000,000");
        require(_royaltyFee <= 1000, "Royalty fee cannot exceed 10%");
        require(_royaltyRecipient != address(0), "Invalid royalty recipient");
        
        maxSupply = _maxSupply;
        mintPrice = _mintPrice;
        
        // Set default royalty
        _setDefaultRoyalty(_royaltyRecipient, _royaltyFee);
        
        // Start token IDs at 1
        _tokenIdCounter.increment();
    }
    
    /**
     * @dev Mint a single NFT
     */
    function mint(address to, string memory _tokenURI) external payable {
        require(mintEnabled, "Minting is disabled");
        require(msg.value >= mintPrice, "Insufficient payment");
        require(totalMinted < maxSupply, "Max supply reached");
        require(to != address(0), "Cannot mint to zero address");
        
        uint256 tokenId = _tokenIdCounter.current();
        _tokenIdCounter.increment();
        totalMinted++;
        
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, _tokenURI);
        
        emit NFTMinted(to, tokenId, _tokenURI);
        
        // Refund excess payment
        if (msg.value > mintPrice) {
            payable(msg.sender).transfer(msg.value - mintPrice);
        }
    }
    
    /**
     * @dev Batch mint multiple NFTs
     */
    function batchMint(address to, uint256 amount, string memory baseURI) external payable {
        require(mintEnabled, "Minting is disabled");
        require(amount > 0 && amount <= 100, "Invalid amount (1-100)");
        require(msg.value >= mintPrice * amount, "Insufficient payment");
        require(totalMinted + amount <= maxSupply, "Exceeds max supply");
        require(to != address(0), "Cannot mint to zero address");
        
        uint256 startTokenId = _tokenIdCounter.current();
        
        for (uint256 i = 0; i < amount; i++) {
            uint256 tokenId = _tokenIdCounter.current();
            _tokenIdCounter.increment();
            totalMinted++;
            
            _safeMint(to, tokenId);
            
            // Set URI with token ID appended
            string memory tokenURI = string(abi.encodePacked(baseURI, "/", _toString(tokenId)));
            _setTokenURI(tokenId, tokenURI);
        }
        
        emit BatchMinted(to, startTokenId, amount);
        
        // Refund excess payment
        uint256 totalCost = mintPrice * amount;
        if (msg.value > totalCost) {
            payable(msg.sender).transfer(msg.value - totalCost);
        }
    }
    
    /**
     * @dev Owner can mint for free (for giveaways, etc.)
     */
    function ownerMint(address to, string memory _tokenURI) external onlyOwner {
        require(totalMinted < maxSupply, "Max supply reached");
        require(to != address(0), "Cannot mint to zero address");
        
        uint256 tokenId = _tokenIdCounter.current();
        _tokenIdCounter.increment();
        totalMinted++;
        
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, _tokenURI);
        
        emit NFTMinted(to, tokenId, _tokenURI);
    }
    
    /**
     * @dev Toggle minting on/off
     */
    function setMintEnabled(bool enabled) external onlyOwner {
        mintEnabled = enabled;
        emit MintStateChanged(enabled);
    }
    
    /**
     * @dev Update mint price
     */
    function setMintPrice(uint256 newPrice) external onlyOwner {
        mintPrice = newPrice;
        emit MintPriceUpdated(newPrice);
    }
    
    /**
     * @dev Withdraw contract balance to owner
     */
    function withdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        
        payable(owner()).transfer(balance);
    }
    
    /**
     * @dev Emergency withdrawal (if withdraw fails)
     */
    function emergencyWithdraw() external onlyOwner {
        (bool success, ) = payable(owner()).call{value: address(this).balance}("");
        require(success, "Emergency withdrawal failed");
    }
    
    /**
     * @dev Get contract stats
     */
    function getContractStats() external view returns (
        uint256 _totalMinted,
        uint256 _maxSupply,
        uint256 _mintPrice,
        bool _mintEnabled,
        uint256 _remainingSupply
    ) {
        return (
            totalMinted,
            maxSupply,
            mintPrice,
            mintEnabled,
            maxSupply - totalMinted
        );
    }
    
    // Helper function to convert uint to string
    function _toString(uint256 value) internal pure returns (string memory) {
        if (value == 0) return "0";
        
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits -= 1;
            buffer[digits] = bytes1(uint8(48 + uint256(value % 10)));
            value /= 10;
        }
        return string(buffer);
    }
    
    // Required overrides
    function _burn(uint256 tokenId) internal override(ERC721, ERC721URIStorage, ERC721Royalty) {
        super._burn(tokenId);
    }
    
    function tokenURI(uint256 tokenId) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }
    
    function supportsInterface(bytes4 interfaceId) public view override(ERC721, ERC721Royalty) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}