// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

// ============ Interfaces ============

interface INFTCollectionFactory {
    function getDeployedCollections() external view returns (address[] memory);
}

interface INFTCollection {
    function name() external view returns (string memory);
    function symbol() external view returns (string memory);
    function tokenCounter() external view returns (uint256);
    function maxSupply() external view returns (uint256);
    function mintPrice() external view returns (uint256);
    function owner() external view returns (address);
    function baseURI() external view returns (string memory);
}

interface IOpenMarketplace {
    // Direct mapping access (these are public mappings in TheOpenMarket)
    function listings(uint256 listId) external view returns (
        address seller,
        address token,
        uint256 tokenId,
        address payToken,
        uint256 pricePerUnit,
        uint256 amount,
        uint256 expiresAt,
        uint256 createdAt,
        bool isERC1155,
        bool isPrivate,
        address allowedBuyer
    );
    
    function auctions(uint256 auctionId) external view returns (
        address seller,
        address token,
        uint256 tokenId,
        address payToken,
        uint256 minBid,
        uint256 reservePrice,
        uint256 highestBid,
        address highestBidder,
        uint256 endTime,
        bool isERC1155,
        uint256 amount,
        bool reserveMet
    );
    
    function nextListId() external view returns (uint256);
    function nextAuctionId() external view returns (uint256);
}

/// @title Collection Stats Helper
/// @notice Helper contract to aggregate statistics for NFT collections across Factory and Open Marketplace
/// @dev Provides view functions to retrieve comprehensive collection data for off-chain indexing
contract CollectionStatsHelper is Ownable {
    
    // ============ State Variables ============
    
    address public nftFactory;
    address public openMarketplace;
    
    // ============ Structs ============
    
    struct CollectionStats {
        address collectionAddress;
        string name;
        string symbol;
        uint256 totalSupply;
        uint256 maxSupply;
        uint256 mintPrice;
        address owner;
        string baseURI;
        uint256 totalHolders;
        uint256 floorPrice;
        uint256 listedCount;
        uint256 auctionCount;
    }
    
    struct ListingData {
        uint256 listId;
        address token;
        uint256 tokenId;
        address seller;
        uint256 price;
    }
    
    struct AuctionData {
        uint256 auctionId;
        address token;
        uint256 tokenId;
        address seller;
        uint256 minBid;
        uint256 highestBid;
        address highestBidder;
        uint256 endTime;
    }
    
    // ============ Events ============
    
    event FactoryUpdated(address indexed oldFactory, address indexed newFactory);
    event MarketplaceUpdated(address indexed oldMarketplace, address indexed newMarketplace);
    
    // ============ Constructor ============
    
    constructor(
        address _nftFactory,
        address _openMarketplace
    ) Ownable(msg.sender) {
        nftFactory = _nftFactory;
        openMarketplace = _openMarketplace;
    }
    
    // ============ Admin Functions ============
    
    /// @notice Update NFT Factory address
    /// @param _nftFactory New factory address
    function setNFTFactory(address _nftFactory) external onlyOwner {
        address oldFactory = nftFactory;
        nftFactory = _nftFactory;
        emit FactoryUpdated(oldFactory, _nftFactory);
    }
    
    /// @notice Update Open Marketplace address
    /// @param _openMarketplace New marketplace address
    function setOpenMarketplace(address _openMarketplace) external onlyOwner {
        address oldMarketplace = openMarketplace;
        openMarketplace = _openMarketplace;
        emit MarketplaceUpdated(oldMarketplace, _openMarketplace);
    }
    
    // ============ View Functions ============
    
    /// @notice Get all deployed collections from factory
    /// @return Array of collection addresses
    function getAllCollections() public view returns (address[] memory) {
        return INFTCollectionFactory(nftFactory).getDeployedCollections();
    }
    
    /// @notice Get basic stats for a single collection
    /// @param collection Collection address
    /// @return stats Collection statistics
    function getCollectionStats(address collection) public view returns (CollectionStats memory stats) {
        INFTCollection nftCollection = INFTCollection(collection);
        
        stats.collectionAddress = collection;
        
        // Try to get collection data (some may fail if collection doesn't implement all functions)
        try nftCollection.name() returns (string memory name) {
            stats.name = name;
        } catch {}
        
        try nftCollection.symbol() returns (string memory symbol) {
            stats.symbol = symbol;
        } catch {}
        
        try nftCollection.tokenCounter() returns (uint256 counter) {
            stats.totalSupply = counter;
        } catch {}
        
        try nftCollection.maxSupply() returns (uint256 maxSup) {
            stats.maxSupply = maxSup;
        } catch {}
        
        try nftCollection.mintPrice() returns (uint256 price) {
            stats.mintPrice = price;
        } catch {}
        
        try nftCollection.owner() returns (address owner) {
            stats.owner = owner;
        } catch {}
        
        try nftCollection.baseURI() returns (string memory uri) {
            stats.baseURI = uri;
        } catch {}
        
        // Calculate holders
        stats.totalHolders = getUniqueHoldersCount(collection, stats.totalSupply);
        
        // Get marketplace data
        (stats.floorPrice, stats.listedCount, stats.auctionCount) = getMarketplaceStats(collection);
    }
    
    /// @notice Get stats for all collections
    /// @return Array of collection statistics
    function getAllCollectionStats() external view returns (CollectionStats[] memory) {
        address[] memory collections = getAllCollections();
        CollectionStats[] memory allStats = new CollectionStats[](collections.length);
        
        for (uint256 i = 0; i < collections.length; i++) {
            allStats[i] = getCollectionStats(collections[i]);
        }
        
        return allStats;
    }
    
    /// @notice Get all active listings for a collection
    /// @param collection Collection address
    /// @return Array of listing data
    function getCollectionListings(address collection) public view returns (ListingData[] memory) {
        IOpenMarketplace marketplace = IOpenMarketplace(openMarketplace);
        uint256 totalListings = marketplace.nextListId();
        
        // First pass: count how many active listings are for this collection
        uint256 count = _countActiveListings(marketplace, collection, totalListings);
        
        // Second pass: populate the array
        ListingData[] memory listings = new ListingData[](count);
        uint256 index = 0;
        
        for (uint256 listId = 0; listId < totalListings && index < count; listId++) {
            (bool success, ListingData memory listing) = _tryGetListing(marketplace, listId, collection);
            if (success) {
                listings[index] = listing;
                index++;
            }
        }
        
        return listings;
    }
    
    /// @notice Helper to count active listings for a collection
    function _countActiveListings(
        IOpenMarketplace marketplace,
        address collection,
        uint256 totalListings
    ) internal view returns (uint256 count) {
        for (uint256 listId = 0; listId < totalListings; listId++) {
            try marketplace.listings(listId) returns (
                address, // seller
                address token,
                uint256, // tokenId
                address, // payToken
                uint256, // pricePerUnit
                uint256 amount,
                uint256 expiresAt,
                uint256, // createdAt
                bool, // isERC1155
                bool, // isPrivate
                address  // allowedBuyer
            ) {
                if (token == collection && amount > 0 && expiresAt > block.timestamp) {
                    count++;
                }
            } catch {
                continue;
            }
        }
    }
    
    /// @notice Helper to try getting a listing
    function _tryGetListing(
        IOpenMarketplace marketplace,
        uint256 listId,
        address collection
    ) internal view returns (bool success, ListingData memory listing) {
        try marketplace.listings(listId) returns (
            address seller,
            address token,
            uint256 tokenId,
            address, // payToken
            uint256 pricePerUnit,
            uint256 amount,
            uint256 expiresAt,
            uint256, // createdAt
            bool, // isERC1155
            bool, // isPrivate
            address  // allowedBuyer
        ) {
            if (token == collection && amount > 0 && expiresAt > block.timestamp) {
                listing = ListingData({
                    listId: listId,
                    token: token,
                    tokenId: tokenId,
                    seller: seller,
                    price: pricePerUnit
                });
                success = true;
            }
        } catch {
            success = false;
        }
    }
    
    /// @notice Get all active auctions for a collection
    /// @param collection Collection address
    /// @return Array of auction data
    function getCollectionAuctions(address collection) public view returns (AuctionData[] memory) {
        IOpenMarketplace marketplace = IOpenMarketplace(openMarketplace);
        uint256 totalAuctions = marketplace.nextAuctionId();
        
        // First pass: count active auctions for this collection
        uint256 count = _countActiveAuctions(marketplace, collection, totalAuctions);
        
        // Second pass: populate
        AuctionData[] memory auctions = new AuctionData[](count);
        uint256 index = 0;
        
        for (uint256 auctionId = 0; auctionId < totalAuctions && index < count; auctionId++) {
            (bool success, AuctionData memory auction) = _tryGetAuction(marketplace, auctionId, collection);
            if (success) {
                auctions[index] = auction;
                index++;
            }
        }
        
        return auctions;
    }
    
    /// @notice Helper to count active auctions for a collection
    function _countActiveAuctions(
        IOpenMarketplace marketplace,
        address collection,
        uint256 totalAuctions
    ) internal view returns (uint256 count) {
        for (uint256 auctionId = 0; auctionId < totalAuctions; auctionId++) {
            try marketplace.auctions(auctionId) returns (
                address, // seller
                address token,
                uint256, // tokenId
                address, // payToken
                uint256, // minBid
                uint256, // reservePrice
                uint256, // highestBid
                address, // highestBidder
                uint256 endTime,
                bool, // isERC1155
                uint256, // amount
                bool  // reserveMet
            ) {
                if (token == collection && endTime > block.timestamp) {
                    count++;
                }
            } catch {
                continue;
            }
        }
    }
    
    /// @notice Helper to try getting an auction
    function _tryGetAuction(
        IOpenMarketplace marketplace,
        uint256 auctionId,
        address collection
    ) internal view returns (bool success, AuctionData memory auction) {
        try marketplace.auctions(auctionId) returns (
            address seller,
            address token,
            uint256 tokenId,
            address, // payToken
            uint256 minBid,
            uint256, // reservePrice
            uint256 highestBid,
            address highestBidder,
            uint256 endTime,
            bool, // isERC1155
            uint256, // amount
            bool  // reserveMet
        ) {
            if (token == collection && endTime > block.timestamp) {
                auction = AuctionData({
                    auctionId: auctionId,
                    token: token,
                    tokenId: tokenId,
                    seller: seller,
                    minBid: minBid,
                    highestBid: highestBid,
                    highestBidder: highestBidder,
                    endTime: endTime
                });
                success = true;
            }
        } catch {
            success = false;
        }
    }
    
    /// @notice Get marketplace stats for a collection (floor price, listed count, auction count)
    /// @param collection Collection address
    /// @return floorPrice Lowest listing price (0 if no listings)
    /// @return listedCount Number of active listings
    /// @return auctionCount Number of active auctions
    function getMarketplaceStats(address collection) public view returns (
        uint256 floorPrice,
        uint256 listedCount,
        uint256 auctionCount
    ) {
        ListingData[] memory listings = getCollectionListings(collection);
        AuctionData[] memory auctions = getCollectionAuctions(collection);
        
        listedCount = listings.length;
        auctionCount = auctions.length;
        
        // Calculate floor price from listings
        if (listings.length > 0) {
            floorPrice = listings[0].price;
            for (uint256 i = 1; i < listings.length; i++) {
                if (listings[i].price < floorPrice) {
                    floorPrice = listings[i].price;
                }
            }
        }
    }
    
    /// @notice Get unique holders count for a collection
    /// @param collection Collection address
    /// @param totalSupply Total number of tokens minted
    /// @return Number of unique holders
    function getUniqueHoldersCount(address collection, uint256 totalSupply) public view returns (uint256) {
        if (totalSupply == 0) return 0;
        
        IERC721 nft = IERC721(collection);
        address[] memory holders = new address[](totalSupply);
        uint256 uniqueCount = 0;
        
        // This is gas-intensive, meant for view-only off-chain calls
        for (uint256 tokenId = 0; tokenId < totalSupply; tokenId++) {
            try nft.ownerOf(tokenId) returns (address owner) {
                // Check if this owner is already in our list
                bool isUnique = true;
                for (uint256 j = 0; j < uniqueCount; j++) {
                    if (holders[j] == owner) {
                        isUnique = false;
                        break;
                    }
                }
                
                if (isUnique) {
                    holders[uniqueCount] = owner;
                    uniqueCount++;
                }
            } catch {
                // Token might not exist or might be burned
                continue;
            }
        }
        
        return uniqueCount;
    }
    
    /// @notice Get all holders for a collection
    /// @param collection Collection address
    /// @param totalSupply Total number of tokens minted
    /// @return Array of unique holder addresses
    function getAllHolders(address collection, uint256 totalSupply) external view returns (address[] memory) {
        if (totalSupply == 0) return new address[](0);
        
        IERC721 nft = IERC721(collection);
        address[] memory tempHolders = new address[](totalSupply);
        uint256 uniqueCount = 0;
        
        for (uint256 tokenId = 0; tokenId < totalSupply; tokenId++) {
            try nft.ownerOf(tokenId) returns (address owner) {
                bool isUnique = true;
                for (uint256 j = 0; j < uniqueCount; j++) {
                    if (tempHolders[j] == owner) {
                        isUnique = false;
                        break;
                    }
                }
                
                if (isUnique) {
                    tempHolders[uniqueCount] = owner;
                    uniqueCount++;
                }
            } catch {
                continue;
            }
        }
        
        // Create properly sized array
        address[] memory holders = new address[](uniqueCount);
        for (uint256 i = 0; i < uniqueCount; i++) {
            holders[i] = tempHolders[i];
        }
        
        return holders;
    }
    
    /// @notice Batch get stats for multiple collections
    /// @param collections Array of collection addresses
    /// @return Array of collection statistics
    function getBatchCollectionStats(address[] calldata collections) external view returns (CollectionStats[] memory) {
        CollectionStats[] memory stats = new CollectionStats[](collections.length);
        
        for (uint256 i = 0; i < collections.length; i++) {
            stats[i] = getCollectionStats(collections[i]);
        }
        
        return stats;
    }
}
