// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Royalty.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title LumioNFT
 * @dev ERC721 NFT contract with royalty support and minting capabilities
 */
contract LumioNFT is ERC721URIStorage, ERC721Royalty, Ownable, ReentrancyGuard {
    using Counters for Counters.Counter;
    
    Counters.Counter private _tokenIds;
    
    // Mapping from token ID to creator
    mapping(uint256 => address) public tokenCreators;
    
    // Mapping from creator to their created tokens
    mapping(address => uint256[]) public creatorTokens;
    
    // Events
    event TokenMinted(
        uint256 indexed tokenId,
        address indexed creator,
        address indexed owner,
        string tokenURI,
        uint96 royaltyFee
    );
    
    constructor() ERC721("Lumio NFT", "LUMIO") {}
    
    /**
     * @dev Mint NFT with royalty information
     * @param to Address to mint the NFT to
     * @param tokenURI Metadata URI for the NFT
     * @param royaltyFee Royalty fee in basis points (e.g., 250 = 2.5%)
     */
    function mintNFT(
        address to,
        string memory tokenURI,
        uint96 royaltyFee
    ) public returns (uint256) {
        require(royaltyFee <= 1000, "Royalty fee cannot exceed 10%"); // Max 10% royalty
        
        _tokenIds.increment();
        uint256 newTokenId = _tokenIds.current();
        
        _mint(to, newTokenId);
        _setTokenURI(newTokenId, tokenURI);
        
        // Set royalty info (creator gets royalties)
        if (royaltyFee > 0) {
            _setTokenRoyalty(newTokenId, msg.sender, royaltyFee);
        }
        
        // Track creator
        tokenCreators[newTokenId] = msg.sender;
        creatorTokens[msg.sender].push(newTokenId);
        
        emit TokenMinted(newTokenId, msg.sender, to, tokenURI, royaltyFee);
        
        return newTokenId;
    }
    
    /**
     * @dev Batch mint multiple NFTs
     */
    function batchMintNFT(
        address to,
        string[] memory tokenURIs,
        uint96 royaltyFee
    ) external returns (uint256[] memory) {
        require(tokenURIs.length > 0, "Must mint at least one token");
        require(tokenURIs.length <= 50, "Cannot mint more than 50 tokens at once");
        
        uint256[] memory tokenIds = new uint256[](tokenURIs.length);
        
        for (uint256 i = 0; i < tokenURIs.length; i++) {
            tokenIds[i] = mintNFT(to, tokenURIs[i], royaltyFee);
        }
        
        return tokenIds;
    }
    
    /**
     * @dev Get tokens created by a specific address
     */
    function getCreatorTokens(address creator) external view returns (uint256[] memory) {
        return creatorTokens[creator];
    }
    
    /**
     * @dev Get total number of tokens minted
     */
    function totalSupply() external view returns (uint256) {
        return _tokenIds.current();
    }
    
    /**
     * @dev Override tokenURI to handle both base URI and individual token URIs
     */
    function tokenURI(uint256 tokenId) public view virtual override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }
    
    /**
     * @dev Override supportsInterface to include royalty interface
     */
    function supportsInterface(bytes4 interfaceId) public view virtual override(ERC721URIStorage, ERC721Royalty) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
    
    /**
     * @dev Override _burn to handle royalty cleanup
     */
    function _burn(uint256 tokenId) internal virtual override(ERC721, ERC721URIStorage, ERC721Royalty) {
        super._burn(tokenId);
    }
}