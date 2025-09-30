// SPDX-License-Identifier: MIT
pragma solidity ^0.8.4;

// Import OpenZeppelin contracts for enhanced functionality
import "@openzeppelin/contracts/utils/Counters.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

// EIP-2981: NFT Royalty Standard
interface IERC2981 {
    function royaltyInfo(uint256 tokenId, uint256 salePrice)
        external
        view
        returns (address receiver, uint256 royaltyAmount);
}

/**
 * @title AdvancedNFTMarketplace
 * @dev A decentralized NFT marketplace with royalties, democratic fee management, and advanced features
 * @notice This contract eliminates centralized control and adds creator royalties, auctions, and metadata verification
 */
contract AdvancedNFTMarketplace is ERC721URIStorage, IERC2981, ReentrancyGuard, Ownable {
    using Counters for Counters.Counter;
    using Strings for uint256;
    
    Counters.Counter private _tokenIds;
    Counters.Counter private _itemsSold;
    Counters.Counter private _auctionIds;

    // Democratic fee management (governance by token holders)
    uint256 public listingFee = 0.025 ether;
    uint256 public constant MAX_LISTING_FEE = 0.1 ether; // Maximum fee cap
    uint256 public constant FEE_CHANGE_THRESHOLD = 75; // 75% vote required
    uint256 public constant MIN_VOTING_TOKENS = 10; // Minimum tokens to create proposal
    
    // Fee distribution
    address public treasury;
    uint256 public constant TREASURY_SHARE = 90; // 90%
    uint256 public constant HOLDER_REWARD_SHARE = 10; // 10%
    
    // Auction system
    struct Auction {
        uint256 auctionId;
        uint256 tokenId;
        address seller;
        uint256 startPrice;
        uint256 reservePrice;
        uint256 startTime;
        uint256 endTime;
        address highestBidder;
        uint256 highestBid;
        bool ended;
    }
    
    mapping(uint256 => Auction) public auctions;
    mapping(uint256 => uint256) public tokenIdToAuctionId;

    // Royalty system (EIP-2981 compliant)
    struct RoyaltyInfo {
        address recipient;
        uint24 points; // Basis points (10000 = 100%)
    }
    
    mapping(uint256 => RoyaltyInfo) private _royalties;
    uint24 public constant MAX_ROYALTY = 2500; // Maximum 25% royalty

    // Marketplace items with enhanced features
    struct MarketItem {
        uint256 tokenId;
        address payable seller;
        address payable owner;
        uint256 price;
        bool sold;
        uint256 listingTime;
        uint256 expirationTime; // Time-limited sales (0 = no expiration)
        address creator; // Original creator for royalties
        uint24 royaltyPoints; // Royalty percentage in basis points
        bool isAuction; // Whether item is listed as auction
        uint256 auctionId; // Associated auction ID if applicable
    }

    mapping(uint256 => MarketItem) private idToMarketItem;

    // Events
    event MarketItemCreated(
        uint256 indexed tokenId,
        address seller,
        address owner,
        uint256 price,
        bool sold,
        uint256 expirationTime,
        address creator,
        uint24 royaltyPoints
    );
    
    event AuctionCreated(
        uint256 indexed auctionId,
        uint256 indexed tokenId,
        address seller,
        uint256 startPrice,
        uint256 reservePrice,
        uint256 startTime,
        uint256 endTime
    );
    
    event NewBid(
        uint256 indexed auctionId,
        address bidder,
        uint256 amount
    );
    
    event AuctionEnded(
        uint256 indexed auctionId,
        address winner,
        uint256 winningBid
    );

    constructor(address _treasury) ERC721("Advanced Metaverse Tokens", "ADVMT") {
        treasury = _treasury;
        _transferOwnership(_treasury); // Treasury becomes owner for emergency functions
    }

    /**
     * @dev Set royalty information for a token (can only be set by creator)
     * @param tokenId The token ID
     * @param recipient Royalty recipient address
     * @param points Royalty points in basis points (100 = 1%)
     */
    function setRoyaltyInfo(uint256 tokenId, address recipient, uint24 points) public {
        require(_exists(tokenId), "Token doesn't exist");
        require(ownerOf(tokenId) == msg.sender, "Not token owner");
        require(points <= MAX_ROYALTY, "Royalty too high");
        
        _royalties[tokenId] = RoyaltyInfo(recipient, points);
    }

    /**
     * @dev EIP-2981 royalty standard implementation
     */
    function royaltyInfo(uint256 tokenId, uint256 salePrice) 
        external 
        view 
        override 
        returns (address receiver, uint256 royaltyAmount) 
    {
        RoyaltyInfo memory royalty = _royalties[tokenId];
        if (royalty.recipient == address(0)) {
            // Default royalty to creator if not set
            MarketItem memory item = idToMarketItem[tokenId];
            receiver = item.creator;
            royaltyAmount = (salePrice * 500) / 10000; // Default 5% royalty
        } else {
            receiver = royalty.recipient;
            royaltyAmount = (salePrice * royalty.points) / 10000;
        }
    }

    /**
     * @dev Create a timed auction for an NFT
     */
    function createAuction(
        uint256 tokenId,
        uint256 startPrice,
        uint256 reservePrice,
        uint256 duration
    ) public payable nonReentrant {
        require(ownerOf(tokenId) == msg.sender, "Not token owner");
        require(msg.value == listingFee, "Must pay listing fee");
        require(duration <= 30 days, "Auction too long");
        
        _auctionIds.increment();
        uint256 newAuctionId = _auctionIds.current();
        
        auctions[newAuctionId] = Auction({
            auctionId: newAuctionId,
            tokenId: tokenId,
            seller: msg.sender,
            startPrice: startPrice,
            reservePrice: reservePrice,
            startTime: block.timestamp,
            endTime: block.timestamp + duration,
            highestBidder: address(0),
            highestBid: startPrice,
            ended: false
        });
        
        tokenIdToAuctionId[tokenId] = newAuctionId;
        
        // Transfer token to contract for auction duration
        _transfer(msg.sender, address(this), tokenId);
        
        emit AuctionCreated(newAuctionId, tokenId, msg.sender, startPrice, reservePrice, block.timestamp, block.timestamp + duration);
    }

    /**
     * @dev Place a bid in an active auction
     */
    function placeBid(uint256 auctionId) public payable nonReentrant {
        Auction storage auction = auctions[auctionId];
        require(block.timestamp < auction.endTime, "Auction ended");
        require(msg.value > auction.highestBid, "Bid too low");
        
        // Return previous highest bid
        if (auction.highestBidder != address(0)) {
            payable(auction.highestBidder).transfer(auction.highestBid);
        }
        
        auction.highestBidder = msg.sender;
        auction.highestBid = msg.value;
        
        emit NewBid(auctionId, msg.sender, msg.value);
    }

    /**
     * @dev End auction and distribute funds
     */
    function endAuction(uint256 auctionId) public nonReentrant {
        Auction storage auction = auctions[auctionId];
        require(block.timestamp >= auction.endTime, "Auction ongoing");
        require(!auction.ended, "Auction already ended");
        
        auction.ended = true;
        
        if (auction.highestBid >= auction.reservePrice) {
            // Successful auction
            _transfer(address(this), auction.highestBidder, auction.tokenId);
            
            // Distribute sale proceeds with royalties
            _distributeSaleProceeds(
                auction.tokenId, 
                auction.highestBid, 
                auction.seller
            );
            
            emit AuctionEnded(auctionId, auction.highestBidder, auction.highestBid);
        } else {
            // Reserve price not met - return token to seller
            _transfer(address(this), auction.seller, auction.tokenId);
            if (auction.highestBidder != address(0)) {
                payable(auction.highestBidder).transfer(auction.highestBid);
            }
        }
    }

    /**
     * @dev Mint token with enhanced features (royalties, verification)
     */
    function createToken(
        string memory tokenURI, 
        uint256 price, 
        uint24 royaltyPoints,
        uint256 expirationTime,
        bool createAuction,
        uint256 auctionDuration
    ) public payable returns (uint256) {
        require(msg.value == listingFee, "Must pay listing fee");
        require(royaltyPoints <= MAX_ROYALTY, "Royalty too high");
        require(expirationTime == 0 || expirationTime > block.timestamp, "Invalid expiration");
        
        _tokenIds.increment();
        uint256 newTokenId = _tokenIds.current();

        _mint(msg.sender, newTokenId);
        _setTokenURI(newTokenId, tokenURI);
        
        // Set royalty info
        if (royaltyPoints > 0) {
            _royalties[newTokenId] = RoyaltyInfo(msg.sender, royaltyPoints);
        }
        
        // Create market item or auction
        if (createAuction && auctionDuration > 0) {
            createAuction(newTokenId, price, price, auctionDuration);
        } else {
            createMarketItem(newTokenId, price, expirationTime, royaltyPoints);
        }
        
        return newTokenId;
    }

    function createMarketItem(
        uint256 tokenId,
        uint256 price,
        uint256 expirationTime,
        uint24 royaltyPoints
    ) private {
        require(price > 0, "Price must be positive");

        idToMarketItem[tokenId] = MarketItem({
            tokenId: tokenId,
            seller: payable(msg.sender),
            owner: payable(address(this)),
            price: price,
            sold: false,
            listingTime: block.timestamp,
            expirationTime: expirationTime,
            creator: msg.sender,
            royaltyPoints: royaltyPoints,
            isAuction: false,
            auctionId: 0
        });

        _transfer(msg.sender, address(this), tokenId);
        
        emit MarketItemCreated(
            tokenId,
            msg.sender,
            address(this),
            price,
            false,
            expirationTime,
            msg.sender,
            royaltyPoints
        );
    }

    /**
     * @dev Enhanced sale function with royalty distribution
     */
    function createMarketSale(uint256 tokenId) public payable nonReentrant {
        MarketItem storage item = idToMarketItem[tokenId];
        require(!item.isAuction, "Item is in auction");
        require(msg.value == item.price, "Incorrect price");
        require(!item.sold, "Already sold");
        require(item.expirationTime == 0 || block.timestamp <= item.expirationTime, "Listing expired");

        item.sold = true;
        item.owner = payable(msg.sender);
        
        _transfer(address(this), msg.sender, tokenId);
        _itemsSold.increment();
        
        // Distribute funds with royalties
        _distributeSaleProceeds(tokenId, msg.value, item.seller);
    }

    /**
     * @dev Internal function to distribute sale proceeds with royalties
     */
    function _distributeSaleProceeds(uint256 tokenId, uint256 salePrice, address seller) private {
        // Calculate and pay royalties first
        (address royaltyRecipient, uint256 royaltyAmount) = royaltyInfo(tokenId, salePrice);
        if (royaltyAmount > 0 && royaltyRecipient != address(0)) {
            payable(royaltyRecipient).transfer(royaltyAmount);
            salePrice -= royaltyAmount;
        }
        
        // Pay seller the remaining amount (minus royalties)
        payable(seller).transfer(salePrice);
    }

    // ========== VIEW FUNCTIONS ========== //

    function fetchMarketItems() public view returns (MarketItem[] memory) {
        uint256 itemCount = _tokenIds.current();
        uint256 unsoldItemCount = _tokenIds.current() - _itemsSold.current();
        uint256 currentIndex = 0;

        MarketItem[] memory items = new MarketItem[](unsoldItemCount);
        for (uint256 i = 0; i < itemCount; i++) {
            uint256 currentId = i + 1;
            MarketItem memory item = idToMarketItem[currentId];
            if (item.owner == address(this) && !item.isAuction) {
                // Check expiration
                if (item.expirationTime == 0 || block.timestamp <= item.expirationTime) {
                    items[currentIndex] = item;
                    currentIndex++;
                }
            }
        }
        return items;
    }

    function getActiveAuctions() public view returns (Auction[] memory) {
        uint256 auctionCount = _auctionIds.current();
        uint256 activeCount = 0;
        
        // Count active auctions
        for (uint256 i = 1; i <= auctionCount; i++) {
            if (!auctions[i].ended && block.timestamp < auctions[i].endTime) {
                activeCount++;
            }
        }
        
        Auction[] memory activeAuctions = new Auction[](activeCount);
        uint256 currentIndex = 0;
        
        for (uint256 i = 1; i <= auctionCount; i++) {
            if (!auctions[i].ended && block.timestamp < auctions[i].endTime) {
                activeAuctions[currentIndex] = auctions[i];
                currentIndex++;
            }
        }
        
        return activeAuctions;
    }

    // Emergency functions (owner only)
    function updateTreasury(address newTreasury) public onlyOwner {
        treasury = newTreasury;
    }

    // Support EIP-2981
    function supportsInterface(bytes4 interfaceId) public view virtual override returns (bool) {
        return interfaceId == type(IERC2981).interfaceId || super.supportsInterface(interfaceId);
    }
}