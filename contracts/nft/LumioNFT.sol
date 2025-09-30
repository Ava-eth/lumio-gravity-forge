// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";
import "@openzeppelin/contracts/interfaces/IERC2981.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

/**
 * @title LumioNFT
 * @dev ERC721 NFT contract with minting, royalties, and marketplace integration
 */
contract LumioNFT is ERC721, ERC721URIStorage, Ownable, IERC2981 {
    using Counters for Counters.Counter;
    using Strings for uint256;
    
    Counters.Counter private _tokenIds;
    
    // Contract configuration
    uint256 public immutable MAX_SUPPLY;
    uint256 public immutable MINT_PRICE;
    uint256 public immutable ROYALTY_FEE; // in basis points (e.g., 500 = 5%)
    
    address public royaltyRecipient;
    bool public mintEnabled = true;
    string public baseTokenURI;
    
    // Events
    event NFTMinted(address indexed to, uint256 indexed tokenId, string tokenURI);
    event BatchMinted(address indexed to, uint256 startTokenId, uint256 amount);
    event MintStateChanged(bool enabled);
    event RoyaltyRecipientUpdated(address indexed newRecipient);
    event BaseURIUpdated(string newBaseURI);
    
    /**
     * @dev Constructor
     * @param _name Name of the NFT collection
     * @param _symbol Symbol of the NFT collection
     * @param _maxSupply Maximum number of NFTs that can be minted
     * @param _mintPrice Price to mint each NFT (in wei)
     * @param _royaltyFee Royalty fee in basis points (e.g., 500 = 5%)
     * @param _royaltyRecipient Address to receive royalties
     * @param _owner Owner of the contract
     */
    constructor(
        string memory _name,
        string memory _symbol,
        uint256 _maxSupply,
        uint256 _mintPrice,
        uint256 _royaltyFee,
        address _royaltyRecipient,
        address _owner
    ) ERC721(_name, _symbol) {
        require(_maxSupply > 0, "Max supply must be greater than 0");
        require(_royaltyFee <= 1000, "Royalty fee cannot exceed 10%");
        require(_royaltyRecipient != address(0), "Invalid royalty recipient");
        require(_owner != address(0), "Invalid owner address");
        
        MAX_SUPPLY = _maxSupply;
        MINT_PRICE = _mintPrice;
        ROYALTY_FEE = _royaltyFee;
        royaltyRecipient = _royaltyRecipient;
        
        _transferOwnership(_owner);
    }
    
    /**
     * @dev Mint a single NFT
     * @param to Address to mint the NFT to
     * @param tokenURI URI for the token metadata
     */
    function mint(address to, string memory tokenURI) external payable returns (uint256) {
        require(mintEnabled, "Minting is disabled");
        require(_tokenIds.current() < MAX_SUPPLY, "Max supply reached");
        require(msg.value >= MINT_PRICE, "Insufficient payment");
        require(to != address(0), "Cannot mint to zero address");
        require(bytes(tokenURI).length > 0, "Token URI cannot be empty");
        
        _tokenIds.increment();
        uint256 newTokenId = _tokenIds.current();
        
        _safeMint(to, newTokenId);
        _setTokenURI(newTokenId, tokenURI);
        
        emit NFTMinted(to, newTokenId, tokenURI);
        return newTokenId;
    }
    
    /**
     * @dev Batch mint multiple NFTs
     * @param to Address to mint the NFTs to
     * @param amount Number of NFTs to mint
     * @param baseURI Base URI for the token metadata
     */
    function batchMint(
        address to, 
        uint256 amount, 
        string memory baseURI
    ) external payable returns (uint256[] memory) {
        require(mintEnabled, "Minting is disabled");
        require(amount > 0 && amount <= 20, "Invalid amount (1-20)");
        require(_tokenIds.current() + amount <= MAX_SUPPLY, "Would exceed max supply");
        require(msg.value >= MINT_PRICE * amount, "Insufficient payment");
        require(to != address(0), "Cannot mint to zero address");
        require(bytes(baseURI).length > 0, "Base URI cannot be empty");
        
        uint256[] memory tokenIds = new uint256[](amount);
        uint256 startTokenId = _tokenIds.current() + 1;
        
        for (uint256 i = 0; i < amount; i++) {
            _tokenIds.increment();
            uint256 newTokenId = _tokenIds.current();
            tokenIds[i] = newTokenId;
            
            _safeMint(to, newTokenId);
            _setTokenURI(newTokenId, string(abi.encodePacked(baseURI, "/", newTokenId.toString())));
        }
        
        emit BatchMinted(to, startTokenId, amount);
        return tokenIds;
    }
    
    /**
     * @dev Get total number of minted tokens
     */
    function totalSupply() external view returns (uint256) {
        return _tokenIds.current();
    }
    
    /**
     * @dev Enable or disable minting
     * @param enabled Whether minting should be enabled
     */
    function setMintEnabled(bool enabled) external onlyOwner {
        mintEnabled = enabled;
        emit MintStateChanged(enabled);
    }
    
    /**
     * @dev Set base token URI
     * @param newBaseURI New base URI for tokens
     */
    function setBaseURI(string memory newBaseURI) external onlyOwner {
        baseTokenURI = newBaseURI;
        emit BaseURIUpdated(newBaseURI);
    }
    
    /**
     * @dev Update royalty recipient
     * @param newRecipient New royalty recipient address
     */
    function setRoyaltyRecipient(address newRecipient) external onlyOwner {
        require(newRecipient != address(0), "Invalid recipient address");
        royaltyRecipient = newRecipient;
        emit RoyaltyRecipientUpdated(newRecipient);
    }
    
    /**
     * @dev Withdraw contract balance to owner
     */
    function withdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        
        (bool success, ) = payable(owner()).call{value: balance}("");
        require(success, "Withdrawal failed");
    }
    
    /**
     * @dev Emergency withdraw - withdraw funds to a specific address
     * @param to Address to withdraw funds to
     */
    function emergencyWithdraw(address payable to) external onlyOwner {
        require(to != address(0), "Invalid withdrawal address");
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        
        (bool success, ) = to.call{value: balance}("");
        require(success, "Emergency withdrawal failed");
    }
    
    // ============ ROYALTY IMPLEMENTATION ============
    
    /**
     * @dev Returns royalty info for EIP-2981
     * @param salePrice Sale price of the NFT
     */
    function royaltyInfo(uint256, uint256 salePrice) 
        external 
        view 
        override 
        returns (address, uint256) 
    {
        uint256 royaltyAmount = (salePrice * ROYALTY_FEE) / 10000;
        return (royaltyRecipient, royaltyAmount);
    }
    
    // ============ VIEW FUNCTIONS ============
    
    /**
     * @dev Get contract configuration
     */
    function getContractInfo() external view returns (
        uint256 maxSupply,
        uint256 mintPrice,
        uint256 royaltyFee,
        address royaltyRecipientAddr,
        uint256 totalMinted,
        bool isMintEnabled
    ) {
        return (
            MAX_SUPPLY,
            MINT_PRICE,
            ROYALTY_FEE,
            royaltyRecipient,
            _tokenIds.current(),
            mintEnabled
        );
    }
    
    /**
     * @dev Get remaining supply
     */
    function remainingSupply() external view returns (uint256) {
        return MAX_SUPPLY - _tokenIds.current();
    }
    
    // ============ OVERRIDE FUNCTIONS ============
    
    function supportsInterface(bytes4 interfaceId) 
        public 
        view 
        virtual 
        override(ERC721, ERC721URIStorage, IERC165) 
        returns (bool) 
    {
        return interfaceId == type(IERC2981).interfaceId || super.supportsInterface(interfaceId);
    }
    
    function _burn(uint256 tokenId) internal override(ERC721, ERC721URIStorage) {
        super._burn(tokenId);
    }
    
    function tokenURI(uint256 tokenId) 
        public 
        view 
        override(ERC721, ERC721URIStorage) 
        returns (string memory) 
    {
        return super.tokenURI(tokenId);
    }
    
    function _baseURI() internal view virtual override returns (string memory) {
        return baseTokenURI;
    }
}