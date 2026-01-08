// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

// TheOpenMarketV2 - External NFT Collections Marketplace with Collection Offers
// Inherits all V1 functionality + adds collection offer support
// V1 remains operational at 0x8Aa4264b11dDceb272DE50CE5792D3B299845184

import "./TheOpenMarket.sol";

/// @title TheOpenMarketV2
/// @notice Enhanced marketplace for external NFT collections with collection offer support
/// @dev Extends TheOpenMarket V1 with makeCollectionOffer, acceptCollectionOffer, cancelCollectionOffer
contract TheOpenMarketV2 is TheOpenMarket {
    
    // =============================================================
    // STORAGE (V2 ADDITIONS)
    // =============================================================
    
    // Collection-level offers (inherited struct from V1, now functional)
    // mapping(uint256 => CollectionOffer) public collectionOffers; // Already in V1
    mapping(address => uint256[]) private collectionOfferIds; // Track offers by collection
    
    // =============================================================
    // EVENTS (V2 ADDITIONS - complement V1 events)
    // =============================================================
    
    // Collection offer events already defined in V1 (lines 148-157)
    // event CollectionOfferMade(uint256 indexed collectionOfferId, address indexed collection, ...);
    // event CollectionOfferAccepted(uint256 indexed collectionOfferId, uint256 indexed tokenId, address seller);
    // event CollectionOfferCancelled(uint256 indexed collectionOfferId);
    
    // =============================================================
    // CONSTRUCTOR
    // =============================================================
    
    constructor(address initialOwner, address _treasury) 
        TheOpenMarket(initialOwner, _treasury) 
    {}
    
    // =============================================================
    // COLLECTION OFFER FUNCTIONS (NEW IN V2)
    // =============================================================
    
    /// @notice Make an offer to buy any NFT from a collection at a fixed price
    /// @param collection The NFT collection address
    /// @param quantity Number of NFTs willing to buy at this price
    /// @param duration Offer validity duration in seconds
    function makeCollectionOffer(
        address collection,
        uint256 quantity,
        uint256 duration
    ) external payable whenNotPaused nonReentrant notBlacklisted(msg.sender) collectionNotBlacklisted(collection) {
        require(msg.value > 0, "Offer must have value");
        require(quantity > 0, "Quantity must be > 0");
        require(duration > 0, "Duration must be > 0");
        require(duration <= 90 days, "Duration too long");
        
        // Only allow offers on ERC721 collections (not ERC1155)
        require(!_isERC1155(collection), "Collection offers only for ERC721");
        
        uint256 expiryTime = block.timestamp + duration;
        uint256 offerId = nextCollectionOfferId++;
        
        // Store the collection offer
        collectionOffers[offerId] = CollectionOffer({
            collection: collection,
            offeror: msg.sender,
            offerPrice: msg.value,
            payToken: address(0), // Collection offers only support native token (G)
            quantity: quantity,
            expiresAt: expiryTime,
            active: true
        });
        
        // Track by collection for efficient lookup
        collectionOfferIds[collection].push(offerId);
        
        emit CollectionOfferMade(
            offerId,
            collection,
            msg.sender,
            msg.value,
            quantity,
            expiryTime
        );
    }
    
    /// @notice Accept a collection offer by selling an NFT at the offered price
    /// @param collection The NFT collection address
    /// @param tokenId The specific token to sell
    /// @param offerId The collection offer ID to accept
    function acceptCollectionOffer(
        address collection,
        uint256 tokenId,
        uint256 offerId
    ) external whenNotPaused nonReentrant notBlacklisted(msg.sender) collectionNotBlacklisted(collection) {
        CollectionOffer storage offer = collectionOffers[offerId];
        
        // Validate offer
        require(offer.active, "Offer not active");
        require(offer.collection == collection, "Collection mismatch");
        require(block.timestamp <= offer.expiresAt, "Offer expired");
        require(offer.quantity > 0, "No quantity left");
        
        // Verify seller owns the NFT
        require(IERC721(collection).ownerOf(tokenId) == msg.sender, "Not owner");
        require(
            IERC721(collection).getApproved(tokenId) == address(this) ||
            IERC721(collection).isApprovedForAll(msg.sender, address(this)),
            "Market not approved"
        );
        
        uint256 salePrice = offer.offerPrice;
        address payable seller = payable(msg.sender);
        address buyer = offer.offeror;
        
        // Update offer quantity
        unchecked {
            offer.quantity--;
        }
        
        if (offer.quantity == 0) {
            offer.active = false;
        }
        
        // Update analytics
        _updateAnalytics(collection, salePrice, 0);
        
        emit CollectionOfferAccepted(offerId, tokenId, msg.sender);
        
        // Transfer NFT from seller to buyer
        IERC721(collection).safeTransferFrom(msg.sender, buyer, tokenId);
        
        // Distribute payment (native token only for collection offers)
        _distributeNativePayment(collection, tokenId, seller, salePrice);
    }
    
    /// @notice Cancel a collection offer and refund the escrowed funds
    /// @param offerId The collection offer ID to cancel
    function cancelCollectionOffer(
        uint256 offerId
    ) external nonReentrant {
        CollectionOffer storage offer = collectionOffers[offerId];
        
        require(offer.offeror == msg.sender, "Not offeror");
        require(offer.active, "Offer not active");
        
        uint256 refundAmount = offer.offerPrice * offer.quantity;
        
        // Mark inactive before external call
        offer.active = false;
        offer.quantity = 0;
        
        emit CollectionOfferCancelled(offerId);
        
        // Refund escrowed funds
        (bool success, ) = payable(msg.sender).call{value: refundAmount}("");
        require(success, "Refund failed");
    }
    
    /// @notice Get all active collection offers for a specific collection
    /// @param collection The NFT collection address
    /// @return Array of CollectionOffer structs (only active, non-expired)
    function getCollectionOffers(
        address collection
    ) external view returns (CollectionOffer[] memory) {
        uint256[] storage offerIds = collectionOfferIds[collection];
        
        // Count active offers
        uint256 activeCount = 0;
        for (uint256 i = 0; i < offerIds.length; i++) {
            CollectionOffer storage offer = collectionOffers[offerIds[i]];
            if (offer.active && block.timestamp <= offer.expiresAt && offer.quantity > 0) {
                activeCount++;
            }
        }
        
        // Build result array
        CollectionOffer[] memory result = new CollectionOffer[](activeCount);
        uint256 resultIndex = 0;
        
        for (uint256 i = 0; i < offerIds.length; i++) {
            CollectionOffer storage offer = collectionOffers[offerIds[i]];
            if (offer.active && block.timestamp <= offer.expiresAt && offer.quantity > 0) {
                result[resultIndex] = offer;
                resultIndex++;
            }
        }
        
        return result;
    }
    
    /// @notice Get a specific collection offer by ID
    /// @param offerId The collection offer ID
    /// @return CollectionOffer struct
    function getCollectionOfferById(
        uint256 offerId
    ) external view returns (CollectionOffer memory) {
        return collectionOffers[offerId];
    }
    
    // =============================================================
    // EMERGENCY CLEANUP (V2 ADDITION)
    // =============================================================
    
    /// @notice Cleanup expired collection offers (owner only, for gas optimization)
    /// @param collection The NFT collection address
    /// @param maxCleanup Maximum number of offers to clean up
    function cleanupExpiredCollectionOffers(
        address collection,
        uint256 maxCleanup
    ) external onlyOwner {
        uint256[] storage offerIds = collectionOfferIds[collection];
        uint256 cleaned = 0;
        
        for (uint256 i = 0; i < offerIds.length && cleaned < maxCleanup; i++) {
            CollectionOffer storage offer = collectionOffers[offerIds[i]];
            
            // Refund and deactivate expired offers
            if (offer.active && block.timestamp > offer.expiresAt) {
                uint256 refundAmount = offer.offerPrice * offer.quantity;
                offer.active = false;
                offer.quantity = 0;
                
                // Refund to offeror
                if (refundAmount > 0) {
                    (bool success, ) = payable(offer.offeror).call{value: refundAmount}("");
                    require(success, "Cleanup refund failed");
                }
                
                emit CollectionOfferCancelled(offerIds[i]);
                cleaned++;
            }
        }
    }
}
