// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

/**
 * @title Lumio Marketplace for Base Chain
 * @notice Port of LumioMarketplaceV2 for Base — marketplace fees collected in ERC20 $G.
 * @dev Key differences from Gravity version:
 *      - Marketplace fee (2.5%) on sales collected in ERC20 $G via transferFrom (from buyer)
 *      - Listing/sale prices and royalties remain in native ETH
 *      - Offers and auctions use native ETH escrow
 *      - Buyer must approve this contract for $G to cover the marketplace fee
 *
 * $G on Base: 0x9C7BEBa8F6eF6643aBd725e45a4E8387eF260649
 * @custom:security-contact security@lumio.markets
 */

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";

interface IRoyaltyInfo {
    function royaltyInfo(uint256 tokenId, uint256 salePrice)
        external view returns (address receiver, uint256 royaltyAmount);
}

interface INFTCollectionFactory {
    function getDeployedCollections() external view returns (address[] memory);
}

/// @title Lumio Marketplace (Base)
/// @notice NFT marketplace with native ETH trading; platform fees in ERC20 $G
contract LumioMarketplaceBase is Ownable, ReentrancyGuard, Pausable, IERC721Receiver {
    using SafeERC20 for IERC20;

    // ============ State Variables ============

    address[] public factories;
    mapping(address => bool) public isFactory;

    uint256 public marketplaceFee = 250; // 2.5% in basis points
    address public treasury;

    /// @notice ERC20 $G token for fee collection
    IERC20 public feeToken;

    mapping(address => bool) public allowedCollections;

    struct Listing {
        address collection;
        uint256 tokenId;
        address payable seller;
        uint256 price;          // In native ETH
        bool active;
        bool isPrivate;
        address allowedBuyer;
    }

    struct Auction {
        address collection;
        uint256 tokenId;
        address payable seller;
        uint256 minBid;
        uint256 highestBid;
        address payable highestBidder;
        uint256 endTime;
        bool active;
        bool isPrivate;
        address allowedBidder;
    }

    struct Offer {
        address collection;
        uint256 tokenId;
        address offeror;
        uint256 offerPrice;     // In native ETH
        uint256 expiryTime;
        bool active;
    }

    struct CollectionOffer {
        address collection;
        address offeror;
        uint256 offerPrice;
        uint256 quantity;
        uint256 expiryTime;
        bool active;
    }

    struct RoyaltySplit {
        address[] recipients;
        uint256[] shares;
    }

    mapping(address => mapping(uint256 => Listing)) public listings;
    mapping(address => mapping(uint256 => Auction)) public auctions;
    mapping(address => uint256) public pendingWithdrawals;
    mapping(address => mapping(uint256 => RoyaltySplit)) private royaltySplits;
    mapping(address => mapping(uint256 => Offer[])) private offers;
    mapping(address => CollectionOffer[]) private collectionOffers;
    mapping(address => mapping(uint256 => uint256)) public offerCount;
    mapping(address => mapping(uint256 => address)) public originalOwners;

    // ============ Events ============
    event NFTListed(address indexed collection, uint256 indexed tokenId, address seller, uint256 price, bool isPrivate);
    event NFTSold(address indexed collection, uint256 indexed tokenId, address indexed buyer, address seller, uint256 price);
    event NFTDelisted(address indexed collection, uint256 indexed tokenId);
    event AuctionCreated(address indexed collection, uint256 indexed tokenId, uint256 minBid, uint256 endTime, bool isPrivate);
    event BidPlaced(address indexed collection, uint256 indexed tokenId, address indexed bidder, uint256 bid);
    event AuctionEnded(address indexed collection, uint256 indexed tokenId, address indexed winner, uint256 amount);
    event AuctionCancelled(address indexed collection, uint256 indexed tokenId);
    event Withdrawal(address indexed user, uint256 amount);
    event CollectionAllowed(address indexed collection, bool allowed);
    event OfferMade(address indexed collection, uint256 indexed tokenId, address indexed offeror, uint256 amount, uint256 expiryTime);
    event OfferAccepted(address indexed collection, uint256 indexed tokenId, address indexed seller, address buyer, uint256 amount);
    event OfferCancelled(address indexed collection, uint256 indexed tokenId, address indexed offeror);
    event CollectionOfferMade(address indexed collection, address indexed offeror, uint256 price, uint256 quantity, uint256 expiryTime);
    event FeeUpdated(uint256 oldFee, uint256 newFee);
    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event FeeTokenUpdated(address indexed oldToken, address indexed newToken);
    event FactoryAdded(address indexed factory);
    event FactoryRemoved(address indexed factory);

    // ============ Custom Errors ============
    error InvalidPrice();
    error CollectionNotAllowed();
    error NotTokenOwner();
    error NotListed();
    error NotSeller();
    error NotForSale();
    error InsufficientPayment();
    error NotAllowedBuyer();
    error InvalidBid();
    error NoActiveAuction();
    error AuctionStillActive();
    error AuctionNotEnded();
    error BidsExist();
    error NotAllowedBidder();
    error NothingToWithdraw();
    error InvalidFee();
    error InvalidAddress();
    error InvalidFeeToken();
    error OfferMustHaveValue();
    error InvalidDuration();
    error OfferNotActive();
    error OfferExpired();
    error NotYourOffer();
    error ETHTransferFailed();
    error FactoryAlreadyAdded();
    error FactoryNotFound();

    // ============ Constructor ============
    /// @param _treasury Treasury address
    /// @param _feeToken ERC20 $G token address on Base
    constructor(address _treasury, address _feeToken) Ownable(msg.sender) {
        if (_treasury == address(0)) revert InvalidAddress();
        if (_feeToken == address(0)) revert InvalidFeeToken();
        treasury = _treasury;
        feeToken = IERC20(_feeToken);
    }

    // ============ Admin ============

    function addFactory(address _factory) external onlyOwner {
        if (_factory == address(0)) revert InvalidAddress();
        if (isFactory[_factory]) revert FactoryAlreadyAdded();
        factories.push(_factory);
        isFactory[_factory] = true;
        emit FactoryAdded(_factory);
    }

    function removeFactory(address _factory) external onlyOwner {
        if (!isFactory[_factory]) revert FactoryNotFound();
        isFactory[_factory] = false;
        for (uint256 i = 0; i < factories.length; i++) {
            if (factories[i] == _factory) {
                factories[i] = factories[factories.length - 1];
                factories.pop();
                break;
            }
        }
        emit FactoryRemoved(_factory);
    }

    function setFeeToken(address _feeToken) external onlyOwner {
        if (_feeToken == address(0)) revert InvalidFeeToken();
        address old = address(feeToken);
        feeToken = IERC20(_feeToken);
        emit FeeTokenUpdated(old, _feeToken);
    }

    function updateFee(uint256 newFee) external onlyOwner {
        if (newFee > 1000) revert InvalidFee();
        uint256 oldFee = marketplaceFee;
        marketplaceFee = newFee;
        emit FeeUpdated(oldFee, newFee);
    }

    function updateTreasury(address newTreasury) external onlyOwner {
        if (newTreasury == address(0)) revert InvalidAddress();
        address old = treasury;
        treasury = newTreasury;
        emit TreasuryUpdated(old, newTreasury);
    }

    function setCollectionAllowed(address collection, bool allowed) external onlyOwner {
        allowedCollections[collection] = allowed;
        emit CollectionAllowed(collection, allowed);
    }

    function bulkSetCollectionAllowed(address[] calldata collections, bool allowed) external onlyOwner {
        for (uint256 i = 0; i < collections.length; i++) {
            allowedCollections[collections[i]] = allowed;
            emit CollectionAllowed(collections[i], allowed);
        }
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    // ============ Listings (ETH trading, $G fees) ============

    function listNFT(
        address collection, uint256 tokenId, uint256 price,
        bool isPrivate, address allowedBuyer
    ) external nonReentrant whenNotPaused {
        if (price == 0) revert InvalidPrice();
        if (!allowedCollections[collection]) revert CollectionNotAllowed();
        IERC721 nft = IERC721(collection);
        if (nft.ownerOf(tokenId) != msg.sender) revert NotTokenOwner();

        originalOwners[collection][tokenId] = msg.sender;
        listings[collection][tokenId] = Listing({
            collection: collection, tokenId: tokenId,
            seller: payable(msg.sender), price: price, active: true,
            isPrivate: isPrivate, allowedBuyer: allowedBuyer
        });
        emit NFTListed(collection, tokenId, msg.sender, price, isPrivate);
        nft.safeTransferFrom(msg.sender, address(this), tokenId);
    }

    function delistNFT(address collection, uint256 tokenId) external nonReentrant {
        Listing storage listing = listings[collection][tokenId];
        if (!listing.active) revert NotListed();
        if (listing.seller != msg.sender) revert NotSeller();
        listing.active = false;
        delete originalOwners[collection][tokenId];
        IERC721(collection).safeTransferFrom(address(this), msg.sender, tokenId);
        emit NFTDelisted(collection, tokenId);
    }

    /// @notice Buy listed NFT. msg.value = listing price (ETH). Buyer must have approved feeToken for marketplace fee.
    function buyNFT(address collection, uint256 tokenId) external payable nonReentrant whenNotPaused {
        Listing storage listing = listings[collection][tokenId];
        if (!listing.active) revert NotForSale();
        if (msg.value < listing.price) revert InsufficientPayment();
        if (!allowedCollections[collection]) revert CollectionNotAllowed();
        if (listing.isPrivate && msg.sender != listing.allowedBuyer) revert NotAllowedBuyer();

        listing.active = false;
        delete originalOwners[collection][tokenId];

        // Royalties (in ETH)
        uint256 royaltyAmount = 0;
        address royaltyReceiver = address(0);
        try IRoyaltyInfo(collection).royaltyInfo(tokenId, listing.price) returns (address receiver, uint256 amount) {
            royaltyReceiver = receiver;
            royaltyAmount = amount;
        } catch {}

        // Platform fee in ERC20 $G (pulled from buyer)
        uint256 feeBps = (listing.price * marketplaceFee) / 10000;
        // Note: feeBps is the ETH-equivalent amount. For simplicity, we charge the same nominal amount in $G.
        // In production, use an oracle for accurate conversion. Here we use 1:1 nominal for consistency.
        if (feeBps > 0) {
            feeToken.safeTransferFrom(msg.sender, treasury, feeBps);
        }

        // Seller gets full ETH minus royalties only (platform fee taken in $G)
        uint256 sellerProceeds = listing.price - royaltyAmount;

        if (royaltyAmount > 0 && royaltyReceiver != address(0)) {
            _safeTransferETH(royaltyReceiver, royaltyAmount);
        }

        IERC721(collection).safeTransferFrom(address(this), msg.sender, tokenId);
        _safeTransferETH(listing.seller, sellerProceeds);

        // Refund excess ETH
        if (msg.value > listing.price) {
            _safeTransferETH(msg.sender, msg.value - listing.price);
        }

        emit NFTSold(collection, tokenId, msg.sender, listing.seller, listing.price);
    }

    // ============ Auctions ============

    function createAuction(
        address collection, uint256 tokenId, uint256 minBid,
        uint256 duration, bool isPrivate, address allowedBidder
    ) external nonReentrant whenNotPaused {
        if (!allowedCollections[collection]) revert CollectionNotAllowed();
        if (minBid == 0) revert InvalidBid();
        IERC721 nft = IERC721(collection);
        if (nft.ownerOf(tokenId) != msg.sender) revert NotTokenOwner();
        uint256 endTime = block.timestamp + duration;
        originalOwners[collection][tokenId] = msg.sender;
        auctions[collection][tokenId] = Auction({
            collection: collection, tokenId: tokenId,
            seller: payable(msg.sender), minBid: minBid,
            highestBid: 0, highestBidder: payable(address(0)),
            endTime: endTime, active: true,
            isPrivate: isPrivate, allowedBidder: allowedBidder
        });
        emit AuctionCreated(collection, tokenId, minBid, endTime, isPrivate);
        nft.safeTransferFrom(msg.sender, address(this), tokenId);
    }

    function placeBid(address collection, uint256 tokenId) external payable nonReentrant whenNotPaused {
        Auction storage auction = auctions[collection][tokenId];
        if (!auction.active) revert NoActiveAuction();
        if (block.timestamp >= auction.endTime) revert AuctionStillActive();
        if (msg.value < auction.minBid || msg.value <= auction.highestBid) revert InvalidBid();
        if (auction.isPrivate && msg.sender != auction.allowedBidder) revert NotAllowedBidder();
        if (auction.highestBidder != address(0)) {
            pendingWithdrawals[auction.highestBidder] += auction.highestBid;
        }
        auction.highestBid = msg.value;
        auction.highestBidder = payable(msg.sender);
        emit BidPlaced(collection, tokenId, msg.sender, msg.value);
    }

    function cancelAuction(address collection, uint256 tokenId) external nonReentrant {
        Auction storage auction = auctions[collection][tokenId];
        if (!auction.active) revert NoActiveAuction();
        if (auction.seller != msg.sender) revert NotSeller();
        if (auction.highestBid > 0) revert BidsExist();
        auction.active = false;
        delete originalOwners[collection][tokenId];
        IERC721(collection).safeTransferFrom(address(this), msg.sender, tokenId);
        emit AuctionCancelled(collection, tokenId);
    }

    /// @notice End auction. Winner must have approved feeToken for marketplace fee.
    function endAuction(address collection, uint256 tokenId) external nonReentrant {
        Auction storage auction = auctions[collection][tokenId];
        if (!auction.active) revert NoActiveAuction();
        if (block.timestamp < auction.endTime) revert AuctionNotEnded();
        auction.active = false;
        delete originalOwners[collection][tokenId];

        if (auction.highestBidder == address(0)) {
            IERC721(collection).safeTransferFrom(address(this), auction.seller, tokenId);
            emit AuctionEnded(collection, tokenId, address(0), 0);
            return;
        }

        uint256 royaltyAmount = 0;
        address royaltyReceiver = address(0);
        try IRoyaltyInfo(collection).royaltyInfo(tokenId, auction.highestBid) returns (address receiver, uint256 amount) {
            royaltyReceiver = receiver;
            royaltyAmount = amount;
        } catch {}

        // Platform fee in $G from winner
        uint256 feeBps = (auction.highestBid * marketplaceFee) / 10000;
        if (feeBps > 0) {
            feeToken.safeTransferFrom(auction.highestBidder, treasury, feeBps);
        }

        uint256 sellerProceeds = auction.highestBid - royaltyAmount;
        if (royaltyAmount > 0 && royaltyReceiver != address(0)) {
            _safeTransferETH(royaltyReceiver, royaltyAmount);
        }
        _safeTransferETH(auction.seller, sellerProceeds);
        IERC721(collection).safeTransferFrom(address(this), auction.highestBidder, tokenId);
        emit AuctionEnded(collection, tokenId, auction.highestBidder, auction.highestBid);
    }

    // ============ Offers ============

    function makeOffer(address collection, uint256 tokenId, uint256 duration) external payable nonReentrant whenNotPaused {
        if (msg.value == 0) revert OfferMustHaveValue();
        if (!allowedCollections[collection]) revert CollectionNotAllowed();
        if (duration == 0) revert InvalidDuration();
        uint256 expiryTime = block.timestamp + duration;
        offers[collection][tokenId].push(Offer({
            collection: collection, tokenId: tokenId,
            offeror: msg.sender, offerPrice: msg.value,
            expiryTime: expiryTime, active: true
        }));
        unchecked { offerCount[collection][tokenId]++; }
        emit OfferMade(collection, tokenId, msg.sender, msg.value, expiryTime);
    }

    function acceptOffer(address collection, uint256 tokenId, uint256 offerIndex) external nonReentrant whenNotPaused {
        if (!allowedCollections[collection]) revert CollectionNotAllowed();
        Offer storage offer = offers[collection][tokenId][offerIndex];
        if (!offer.active) revert OfferNotActive();
        if (block.timestamp > offer.expiryTime) revert OfferExpired();

        // Verify seller
        IERC721 nft = IERC721(collection);
        address tokenOwner = nft.ownerOf(tokenId);
        bool isOwner = (tokenOwner == msg.sender) ||
                       (tokenOwner == address(this) && originalOwners[collection][tokenId] == msg.sender);
        if (!isOwner) revert NotTokenOwner();

        offer.active = false;

        // Delist if listed
        Listing storage listing = listings[collection][tokenId];
        if (listing.active) { listing.active = false; emit NFTDelisted(collection, tokenId); }
        delete originalOwners[collection][tokenId];

        uint256 salePrice = offer.offerPrice;

        // Royalties in ETH
        uint256 royaltyAmount = 0;
        address royaltyReceiver = address(0);
        try IRoyaltyInfo(collection).royaltyInfo(tokenId, salePrice) returns (address r, uint256 a) {
            royaltyReceiver = r; royaltyAmount = a;
        } catch {}

        // Platform fee in $G from offeror
        uint256 feeBps = (salePrice * marketplaceFee) / 10000;
        if (feeBps > 0) {
            feeToken.safeTransferFrom(offer.offeror, treasury, feeBps);
        }

        uint256 sellerProceeds = salePrice - royaltyAmount;
        if (royaltyAmount > 0 && royaltyReceiver != address(0)) {
            _safeTransferETH(royaltyReceiver, royaltyAmount);
        }

        // Transfer NFT
        if (tokenOwner == address(this)) {
            nft.safeTransferFrom(address(this), offer.offeror, tokenId);
        } else {
            nft.safeTransferFrom(msg.sender, offer.offeror, tokenId);
        }
        _safeTransferETH(msg.sender, sellerProceeds);
        emit OfferAccepted(collection, tokenId, msg.sender, offer.offeror, salePrice);
    }

    function cancelOffer(address collection, uint256 tokenId, uint256 offerIndex) external nonReentrant {
        Offer storage offer = offers[collection][tokenId][offerIndex];
        if (offer.offeror != msg.sender) revert NotYourOffer();
        if (!offer.active) revert OfferNotActive();
        offer.active = false;
        _safeTransferETH(msg.sender, offer.offerPrice);
        emit OfferCancelled(collection, tokenId, msg.sender);
    }

    // ============ Withdrawals ============

    function withdrawPending() external nonReentrant {
        uint256 amount = pendingWithdrawals[msg.sender];
        if (amount == 0) revert NothingToWithdraw();
        pendingWithdrawals[msg.sender] = 0;
        _safeTransferETH(msg.sender, amount);
        emit Withdrawal(msg.sender, amount);
    }

    function withdrawDust(address to) external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        if (balance == 0) revert NothingToWithdraw();
        _safeTransferETH(to, balance);
    }

    function withdrawFeeToken() external onlyOwner {
        uint256 balance = feeToken.balanceOf(address(this));
        if (balance == 0) revert NothingToWithdraw();
        feeToken.safeTransfer(treasury, balance);
    }

    // ============ View Functions ============

    function getFactories() external view returns (address[] memory) { return factories; }
    function getOffers(address collection, uint256 tokenId) external view returns (Offer[] memory) { return offers[collection][tokenId]; }
    function getCollectionOffers(address collection) external view returns (CollectionOffer[] memory) { return collectionOffers[collection]; }

    // ============ Internal ============

    function _safeTransferETH(address to, uint256 amount) internal {
        if (amount == 0) return;
        (bool success, ) = payable(to).call{value: amount}("");
        if (!success) revert ETHTransferFailed();
    }

    function onERC721Received(address, address, uint256, bytes calldata) external pure override returns (bytes4) {
        return IERC721Receiver.onERC721Received.selector;
    }
}
