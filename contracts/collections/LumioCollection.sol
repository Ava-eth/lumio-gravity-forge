// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Royalty.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title LumioCollection
 * @dev ERC721 contract for collections with minting phases and royalties
 */
contract LumioCollection is ERC721URIStorage, ERC721Royalty, Ownable, ReentrancyGuard {
    using Counters for Counters.Counter;
    
    Counters.Counter private _tokenIds;
    
    // Collection info
    string public collectionDescription;
    string public collectionBanner;
    string public collectionWebsite;
    uint256 public maxSupply;
    uint256 public mintPrice;
    bool public mintingActive;
    
    // Minting phases
    struct MintPhase {
        uint256 startTime;
        uint256 endTime;
        uint256 price;
        uint256 maxPerWallet;
        bool whitelistOnly;
    }
    
    mapping(uint256 => MintPhase) public mintPhases;
    mapping(address => bool) public whitelist;
    mapping(address => uint256) public mintedPerWallet;
    
    uint256 public currentPhase;
    uint256 public totalPhases;
    
    // Events
    event CollectionMinted(uint256 indexed tokenId, address indexed owner, string tokenURI);
    event PhaseStarted(uint256 indexed phase, uint256 startTime, uint256 endTime, uint256 price);
    event AddressWhitelisted(address indexed account);
    
    constructor(
        string memory name,
        string memory symbol,
        string memory description,
        string memory banner,
        string memory website,
        uint256 _maxSupply,
        address royaltyRecipient,
        uint96 royaltyFee
    ) ERC721(name, symbol) {
        collectionDescription = description;
        collectionBanner = banner;
        collectionWebsite = website;
        maxSupply = _maxSupply;
        
        // Set default royalty
        if (royaltyFee > 0) {
            _setDefaultRoyalty(royaltyRecipient, royaltyFee);
        }
    }
    
    /**
     * @dev Set up minting phases
     */
    function setupMintPhase(
        uint256 phaseId,
        uint256 startTime,
        uint256 endTime,
        uint256 price,
        uint256 maxPerWallet,
        bool whitelistOnly
    ) external onlyOwner {
        require(startTime < endTime, "Invalid time range");
        require(startTime >= block.timestamp, "Start time in past");
        
        mintPhases[phaseId] = MintPhase({
            startTime: startTime,
            endTime: endTime,
            price: price,
            maxPerWallet: maxPerWallet,
            whitelistOnly: whitelistOnly
        });
        
        if (phaseId >= totalPhases) {
            totalPhases = phaseId + 1;
        }
        
        emit PhaseStarted(phaseId, startTime, endTime, price);
    }
    
    /**
     * @dev Add addresses to whitelist
     */
    function addToWhitelist(address[] calldata addresses) external onlyOwner {
        for (uint256 i = 0; i < addresses.length; i++) {
            whitelist[addresses[i]] = true;
            emit AddressWhitelisted(addresses[i]);
        }
    }
    
    /**
     * @dev Remove address from whitelist
     */
    function removeFromWhitelist(address account) external onlyOwner {
        whitelist[account] = false;
    }
    
    /**
     * @dev Public mint function
     */
    function mint(uint256 quantity, string[] calldata tokenURIs) external payable nonReentrant {
        require(mintingActive, "Minting not active");
        require(quantity > 0 && quantity <= 10, "Invalid quantity");
        require(quantity == tokenURIs.length, "URI count mismatch");
        require(_tokenIds.current() + quantity <= maxSupply, "Exceeds max supply");
        
        MintPhase storage phase = mintPhases[currentPhase];
        require(block.timestamp >= phase.startTime, "Phase not started");
        require(block.timestamp <= phase.endTime, "Phase ended");
        
        if (phase.whitelistOnly) {
            require(whitelist[msg.sender], "Not whitelisted");
        }
        
        require(mintedPerWallet[msg.sender] + quantity <= phase.maxPerWallet, "Exceeds wallet limit");
        require(msg.value >= phase.price * quantity, "Insufficient payment");
        
        mintedPerWallet[msg.sender] += quantity;
        
        for (uint256 i = 0; i < quantity; i++) {
            _tokenIds.increment();
            uint256 tokenId = _tokenIds.current();
            
            _mint(msg.sender, tokenId);
            _setTokenURI(tokenId, tokenURIs[i]);
            
            emit CollectionMinted(tokenId, msg.sender, tokenURIs[i]);
        }
        
        // Refund excess payment
        if (msg.value > phase.price * quantity) {
            payable(msg.sender).transfer(msg.value - (phase.price * quantity));
        }
    }
    
    /**
     * @dev Owner mint (for team, giveaways, etc.)
     */
    function ownerMint(address to, string[] calldata tokenURIs) external onlyOwner {
        require(tokenURIs.length > 0, "No URIs provided");
        require(_tokenIds.current() + tokenURIs.length <= maxSupply, "Exceeds max supply");
        
        for (uint256 i = 0; i < tokenURIs.length; i++) {
            _tokenIds.increment();
            uint256 tokenId = _tokenIds.current();
            
            _mint(to, tokenId);
            _setTokenURI(tokenId, tokenURIs[i]);
            
            emit CollectionMinted(tokenId, to, tokenURIs[i]);
        }
    }
    
    /**
     * @dev Toggle minting active state
     */
    function setMintingActive(bool active) external onlyOwner {
        mintingActive = active;
    }
    
    /**
     * @dev Set current mint phase
     */
    function setCurrentPhase(uint256 phaseId) external onlyOwner {
        require(phaseId < totalPhases, "Invalid phase");
        currentPhase = phaseId;
    }
    
    /**
     * @dev Update collection metadata
     */
    function updateCollectionInfo(
        string calldata description,
        string calldata banner,
        string calldata website
    ) external onlyOwner {
        collectionDescription = description;
        collectionBanner = banner;
        collectionWebsite = website;
    }
    
    /**
     * @dev Withdraw contract balance
     */
    function withdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        payable(owner()).transfer(balance);
    }
    
    /**
     * @dev Get current phase info
     */
    function getCurrentPhase() external view returns (MintPhase memory) {
        return mintPhases[currentPhase];
    }
    
    /**
     * @dev Get total minted
     */
    function totalSupply() external view returns (uint256) {
        return _tokenIds.current();
    }
    
    /**
     * @dev Override functions for royalty support
     */
    function tokenURI(uint256 tokenId) public view virtual override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }
    
    function supportsInterface(bytes4 interfaceId) public view virtual override(ERC721URIStorage, ERC721Royalty) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
    
    function _burn(uint256 tokenId) internal virtual override(ERC721, ERC721URIStorage, ERC721Royalty) {
        super._burn(tokenId);
    }
}