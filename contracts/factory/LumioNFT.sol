// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Royalty.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title LumioNFT
 * @dev ERC721 token with minting, royalties, and controlled supply
 */
contract LumioNFT is ERC721, ERC721URIStorage, ERC721Royalty, Ownable, ReentrancyGuard {
    uint256 private _nextTokenId = 1;
    uint256 public maxSupply;
    uint256 public mintPrice;
    bool public mintEnabled = true;
    
    event Minted(address indexed to, uint256 indexed tokenId, string tokenURI);
    event BatchMinted(address indexed to, uint256 amount, uint256 startTokenId);
    event MintPriceUpdated(uint256 newPrice);
    event MintStatusUpdated(bool enabled);

    constructor(
        string memory name,
        string memory symbol,
        uint256 _maxSupply,
        uint256 _mintPrice,
        uint256 _royaltyFee,
        address _royaltyRecipient,
        address _owner
    ) ERC721(name, symbol) Ownable(_owner) {
        require(_maxSupply > 0, "Max supply must be greater than 0");
        require(_royaltyFee <= 1000, "Royalty fee cannot exceed 10%");
        require(_royaltyRecipient != address(0), "Invalid royalty recipient");
        
        maxSupply = _maxSupply;
        mintPrice = _mintPrice;
        
        // Set default royalty
        _setDefaultRoyalty(_royaltyRecipient, uint96(_royaltyFee));
    }
    
    /**
     * @dev Mint a single NFT
     */
    function mint(address to, string memory _tokenURI) public payable nonReentrant {
        require(mintEnabled, "Minting is not enabled");
        require(msg.value >= mintPrice, "Insufficient payment");
        require(_nextTokenId <= maxSupply, "Max supply reached");
        require(to != address(0), "Cannot mint to zero address");

        uint256 tokenId = _nextTokenId++;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, _tokenURI);

        emit Minted(to, tokenId, _tokenURI);

        // Refund excess payment
        if (msg.value > mintPrice) {
            payable(msg.sender).transfer(msg.value - mintPrice);
        }
    }
    
    /**
     * @dev Batch mint multiple NFTs
     */
    function batchMint(address to, uint256 amount, string memory baseURI) public payable nonReentrant {
        require(mintEnabled, "Minting is not enabled");
        require(amount > 0, "Amount must be greater than 0");
        require(_nextTokenId + amount - 1 <= maxSupply, "Exceeds max supply");
        require(msg.value >= mintPrice * amount, "Insufficient payment");
        require(to != address(0), "Cannot mint to zero address");

        uint256 startTokenId = _nextTokenId;

        for (uint256 i = 0; i < amount; i++) {
            uint256 tokenId = _nextTokenId++;
            _safeMint(to, tokenId);
            
            // Create unique URI for each token
            string memory tokenURI = string(abi.encodePacked(baseURI, "/", _toString(tokenId)));
            _setTokenURI(tokenId, tokenURI);
        }

        emit BatchMinted(to, amount, startTokenId);

        // Refund excess payment
        uint256 totalCost = mintPrice * amount;
        if (msg.value > totalCost) {
            payable(msg.sender).transfer(msg.value - totalCost);
        }
    }
    
    /**
     * @dev Owner can mint for free
     */
    function ownerMint(address to, string memory _tokenURI) public onlyOwner {
        require(_nextTokenId <= maxSupply, "Max supply reached");
        require(to != address(0), "Cannot mint to zero address");

        uint256 tokenId = _nextTokenId++;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, _tokenURI);

        emit Minted(to, tokenId, _tokenURI);
    }
    
    /**
     * @dev Toggle minting on/off
     */
    function setMintEnabled(bool enabled) external onlyOwner {
        mintEnabled = enabled;
        emit MintStatusUpdated(enabled);
    }

    /**
     * @dev Update mint price
     */
    function setMintPrice(uint256 newPrice) external onlyOwner {
        mintPrice = newPrice;
        emit MintPriceUpdated(newPrice);
    }

    /**
     * @dev Withdraw contract balance
     */
    function withdraw() external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        payable(owner()).transfer(balance);
    }

    /**
     * @dev Emergency withdraw
     */
    function emergencyWithdraw() external onlyOwner {
        payable(owner()).transfer(address(this).balance);
    }
    
    /**
     * @dev Get current contract statistics
     */
    function getContractStats() external view returns (
        uint256 totalMinted,
        uint256 _maxSupply,
        uint256 _mintPrice,
        bool _mintEnabled,
        uint256 contractBalance
    ) {
        return (
            _nextTokenId - 1,
            maxSupply,
            mintPrice,
            mintEnabled,
            address(this).balance
        );
    }
    
    /**
     * @dev Convert uint to string
     */
    function _toString(uint256 value) internal pure returns (string memory) {
        if (value == 0) {
            return "0";
        }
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
    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721URIStorage, ERC721Royalty)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}