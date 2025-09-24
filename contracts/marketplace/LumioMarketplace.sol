// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import "@openzeppelin/contracts/interfaces/IERC2981.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title LumioMarketplace
 * @dev NFT marketplace with fixed price sales and auction functionality
 */
contract LumioMarketplace is IERC721Receiver, ReentrancyGuard, Ownable {
    using Counters for Counters.Counter;
    
    Counters.Counter private _listingIds;
    Counters.Counter private _auctionIds;
    
    // Platform fee (in basis points, e.g., 250 = 2.5%)
    uint256 public platformFee = 250; // 2.5%
    uint256 public constant MAX_PLATFORM_FEE = 1000; // 10% max
    
    // Fee recipient
    address public feeRecipient;
    
    struct Listing {
        uint256 listingId;
        address nftContract;
        uint256 tokenId;
        address seller;
        uint256 price;
        uint256 expiresAt;
        bool active;
    }
    
    struct Auction {
        uint256 auctionId;
        address nftContract;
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
    
    // Mappings
    mapping(uint256 => Listing) public listings;
    mapping(uint256 => Auction) public auctions;
    mapping(address => mapping(uint256 => uint256)) public tokenToListingId;
    mapping(address => mapping(uint256 => uint256)) public tokenToAuctionId;
    
    // Events
    event ItemListed(
        uint256 indexed listingId,
        address indexed nftContract,
        uint256 indexed tokenId,
        address seller,
        uint256 price,
        uint256 expiresAt
    );
    
    event ItemSold(
        uint256 indexed listingId,
        address indexed buyer,
        uint256 price
    );
    
    event ListingCancelled(uint256 indexed listingId);
    
    event AuctionCreated(
        uint256 indexed auctionId,
        address indexed nftContract,
        uint256 indexed tokenId,
        address seller,
        uint256 startPrice,
        uint256 reservePrice,
        uint256 startTime,
        uint256 endTime
    );
    
    event BidPlaced(
        uint256 indexed auctionId,
        address indexed bidder,
        uint256 amount
    );
    
    event AuctionEnded(
        uint256 indexed auctionId,
        address indexed winner,
        uint256 winningBid
    );
    
    constructor(address _feeRecipient) {
        feeRecipient = _feeRecipient;
    }
    
    /**
     * @dev List NFT for fixed price sale
     */
    function listItem(
        address nftContract,
        uint256 tokenId,
        uint256 price,
        uint256 duration
    ) external nonReentrant {
        require(price > 0, "Price must be greater than 0");
        require(duration > 0, "Duration must be greater than 0");
        require(IERC721(nftContract).ownerOf(tokenId) == msg.sender, "Not token owner");
        require(IERC721(nftContract).isApprovedForAll(msg.sender, address(this)) || 
                IERC721(nftContract).getApproved(tokenId) == address(this), "Contract not approved");
        
        // Transfer NFT to marketplace
        IERC721(nftContract).safeTransferFrom(msg.sender, address(this), tokenId);
        
        _listingIds.increment();
        uint256 listingId = _listingIds.current();
        
        listings[listingId] = Listing({
            listingId: listingId,
            nftContract: nftContract,
            tokenId: tokenId,
            seller: msg.sender,
            price: price,
            expiresAt: block.timestamp + duration,
            active: true
        });
        
        tokenToListingId[nftContract][tokenId] = listingId;
        
        emit ItemListed(listingId, nftContract, tokenId, msg.sender, price, block.timestamp + duration);
    }
    
    /**
     * @dev Buy listed NFT
     */
    function buyItem(uint256 listingId) external payable nonReentrant {
        Listing storage listing = listings[listingId];
        require(listing.active, "Listing not active");
        require(block.timestamp <= listing.expiresAt, "Listing expired");
        require(msg.value >= listing.price, "Insufficient payment");
        
        listing.active = false;
        
        // Calculate fees
        uint256 totalPrice = listing.price;
        uint256 platformFeeAmount = (totalPrice * platformFee) / 10000;
        uint256 royaltyAmount = 0;
        address royaltyRecipient = address(0);
        
        // Check for royalties (EIP-2981)
        if (IERC165(listing.nftContract).supportsInterface(type(IERC2981).interfaceId)) {
            (royaltyRecipient, royaltyAmount) = IERC2981(listing.nftContract).royaltyInfo(listing.tokenId, totalPrice);
        }
        
        uint256 sellerAmount = totalPrice - platformFeeAmount - royaltyAmount;
        
        // Transfer payments
        if (platformFeeAmount > 0) {
            payable(feeRecipient).transfer(platformFeeAmount);
        }
        
        if (royaltyAmount > 0 && royaltyRecipient != address(0)) {
            payable(royaltyRecipient).transfer(royaltyAmount);
        }
        
        payable(listing.seller).transfer(sellerAmount);
        
        // Transfer NFT to buyer
        IERC721(listing.nftContract).safeTransferFrom(address(this), msg.sender, listing.tokenId);
        
        // Refund excess payment
        if (msg.value > totalPrice) {
            payable(msg.sender).transfer(msg.value - totalPrice);
        }
        
        delete tokenToListingId[listing.nftContract][listing.tokenId];
        
        emit ItemSold(listingId, msg.sender, totalPrice);
    }
    
    /**
     * @dev Cancel listing
     */
    function cancelListing(uint256 listingId) external nonReentrant {
        Listing storage listing = listings[listingId];
        require(listing.seller == msg.sender, "Not the seller");
        require(listing.active, "Listing not active");
        
        listing.active = false;
        
        // Return NFT to seller
        IERC721(listing.nftContract).safeTransferFrom(address(this), listing.seller, listing.tokenId);
        
        delete tokenToListingId[listing.nftContract][listing.tokenId];
        
        emit ListingCancelled(listingId);
    }
    
    /**
     * @dev Create auction
     */
    function createAuction(
        address nftContract,
        uint256 tokenId,
        uint256 startPrice,
        uint256 reservePrice,
        uint256 duration
    ) external nonReentrant {
        require(startPrice > 0, "Start price must be greater than 0");
        require(reservePrice >= startPrice, "Reserve price must be >= start price");
        require(duration >= 3600, "Auction must last at least 1 hour");
        require(duration <= 7 days, "Auction cannot last more than 7 days");
        require(IERC721(nftContract).ownerOf(tokenId) == msg.sender, "Not token owner");
        require(IERC721(nftContract).isApprovedForAll(msg.sender, address(this)) || 
                IERC721(nftContract).getApproved(tokenId) == address(this), "Contract not approved");
        
        // Transfer NFT to marketplace
        IERC721(nftContract).safeTransferFrom(msg.sender, address(this), tokenId);
        
        _auctionIds.increment();
        uint256 auctionId = _auctionIds.current();
        
        auctions[auctionId] = Auction({
            auctionId: auctionId,
            nftContract: nftContract,
            tokenId: tokenId,
            seller: msg.sender,
            startPrice: startPrice,
            reservePrice: reservePrice,
            startTime: block.timestamp,
            endTime: block.timestamp + duration,
            highestBidder: address(0),
            highestBid: 0,
            ended: false
        });
        
        tokenToAuctionId[nftContract][tokenId] = auctionId;
        
        emit AuctionCreated(auctionId, nftContract, tokenId, msg.sender, startPrice, reservePrice, block.timestamp, block.timestamp + duration);
    }
    
    /**
     * @dev Place bid on auction
     */
    function placeBid(uint256 auctionId) external payable nonReentrant {
        Auction storage auction = auctions[auctionId];
        require(!auction.ended, "Auction ended");
        require(block.timestamp >= auction.startTime, "Auction not started");
        require(block.timestamp <= auction.endTime, "Auction expired");
        require(msg.value >= auction.startPrice, "Bid below start price");
        require(msg.value > auction.highestBid, "Bid too low");
        
        // Refund previous highest bidder
        if (auction.highestBidder != address(0)) {
            payable(auction.highestBidder).transfer(auction.highestBid);
        }
        
        auction.highestBidder = msg.sender;
        auction.highestBid = msg.value;
        
        emit BidPlaced(auctionId, msg.sender, msg.value);
    }
    
    /**
     * @dev End auction
     */
    function endAuction(uint256 auctionId) external nonReentrant {
        Auction storage auction = auctions[auctionId];
        require(!auction.ended, "Auction already ended");
        require(block.timestamp > auction.endTime, "Auction still ongoing");
        
        auction.ended = true;
        
        if (auction.highestBid >= auction.reservePrice && auction.highestBidder != address(0)) {
            // Successful auction
            uint256 totalPrice = auction.highestBid;
            uint256 platformFeeAmount = (totalPrice * platformFee) / 10000;
            uint256 royaltyAmount = 0;
            address royaltyRecipient = address(0);
            
            // Check for royalties
            if (IERC165(auction.nftContract).supportsInterface(type(IERC2981).interfaceId)) {
                (royaltyRecipient, royaltyAmount) = IERC2981(auction.nftContract).royaltyInfo(auction.tokenId, totalPrice);
            }
            
            uint256 sellerAmount = totalPrice - platformFeeAmount - royaltyAmount;
            
            // Transfer payments
            if (platformFeeAmount > 0) {
                payable(feeRecipient).transfer(platformFeeAmount);
            }
            
            if (royaltyAmount > 0 && royaltyRecipient != address(0)) {
                payable(royaltyRecipient).transfer(royaltyAmount);
            }
            
            payable(auction.seller).transfer(sellerAmount);
            
            // Transfer NFT to winner
            IERC721(auction.nftContract).safeTransferFrom(address(this), auction.highestBidder, auction.tokenId);
            
            emit AuctionEnded(auctionId, auction.highestBidder, auction.highestBid);
        } else {
            // Auction failed - return NFT to seller
            IERC721(auction.nftContract).safeTransferFrom(address(this), auction.seller, auction.tokenId);
            
            // Refund highest bidder if any
            if (auction.highestBidder != address(0)) {
                payable(auction.highestBidder).transfer(auction.highestBid);
            }
            
            emit AuctionEnded(auctionId, address(0), 0);
        }
        
        delete tokenToAuctionId[auction.nftContract][auction.tokenId];
    }
    
    /**
     * @dev Get active listings
     */
    function getActiveListings() external view returns (Listing[] memory) {
        uint256 activeCount = 0;
        uint256 totalListings = _listingIds.current();
        
        // Count active listings
        for (uint256 i = 1; i <= totalListings; i++) {
            if (listings[i].active && block.timestamp <= listings[i].expiresAt) {
                activeCount++;
            }
        }
        
        Listing[] memory activeListings = new Listing[](activeCount);
        uint256 currentIndex = 0;
        
        for (uint256 i = 1; i <= totalListings; i++) {
            if (listings[i].active && block.timestamp <= listings[i].expiresAt) {
                activeListings[currentIndex] = listings[i];
                currentIndex++;
            }
        }
        
        return activeListings;
    }
    
    /**
     * @dev Get active auctions
     */
    function getActiveAuctions() external view returns (Auction[] memory) {
        uint256 activeCount = 0;
        uint256 totalAuctions = _auctionIds.current();
        
        // Count active auctions
        for (uint256 i = 1; i <= totalAuctions; i++) {
            if (!auctions[i].ended && block.timestamp <= auctions[i].endTime) {
                activeCount++;
            }
        }
        
        Auction[] memory activeAuctions = new Auction[](activeCount);
        uint256 currentIndex = 0;
        
        for (uint256 i = 1; i <= totalAuctions; i++) {
            if (!auctions[i].ended && block.timestamp <= auctions[i].endTime) {
                activeAuctions[currentIndex] = auctions[i];
                currentIndex++;
            }
        }
        
        return activeAuctions;
    }
    
    /**
     * @dev Admin function to update platform fee
     */
    function setPlatformFee(uint256 _platformFee) external onlyOwner {
        require(_platformFee <= MAX_PLATFORM_FEE, "Fee too high");
        platformFee = _platformFee;
    }
    
    /**
     * @dev Admin function to update fee recipient
     */
    function setFeeRecipient(address _feeRecipient) external onlyOwner {
        require(_feeRecipient != address(0), "Invalid address");
        feeRecipient = _feeRecipient;
    }
    
    /**
     * @dev Required for receiving NFTs
     */
    function onERC721Received(address, address, uint256, bytes calldata) external pure override returns (bytes4) {
        return IERC721Receiver.onERC721Received.selector;
    }
}