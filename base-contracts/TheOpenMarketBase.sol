// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

/**
 * @title TheOpenMarket for Base Chain
 * @notice Port of TheOpenMarket + TheOpenMarketV2 for Base.
 *         Platform fees (5% on sales) collected in ERC20 $G token.
 *         Listing fees collected in ERC20 $G (instead of native ETH).
 *         Trading (buy/sell/bid) happens in native ETH or ERC20 pay tokens.
 *         Royalties paid in native ETH.
 *
 * $G on Base: 0x9C7BEBa8F6eF6643aBd725e45a4E8387eF260649
 * @custom:security-contact security@lumio.markets
 */

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";
import "@openzeppelin/contracts/token/ERC721/utils/ERC721Holder.sol";
import "@openzeppelin/contracts/interfaces/IERC2981.sol";
import "@openzeppelin/contracts/utils/introspection/IERC165.sol";

contract TheOpenMarketBase is Ownable, Pausable, ReentrancyGuard, ERC721Holder, ERC1155Holder {
    using SafeERC20 for IERC20;

    // ============ Constants ============
    uint16 internal constant MARKET_FEE_BPS = 500;   // 5%
    uint16 internal constant MAX_BPS = 10000;
    uint16 public constant MAX_ROYALTY_BPS = 1000;    // 10% cap
    uint256 public constant MIN_LISTING_DURATION = 1 hours;
    uint256 public constant AUCTION_EXTENSION = 10 minutes;
    uint256 public constant MIN_BID_INCREMENT_BPS = 500;

    /// @notice Listing fee in ERC20 $G (replaces 2 ETH native fee on Gravity)
    uint256 public listingFee = 2 ether; // 2 $G

    /// @notice Cancellation fee in ERC20 $G
    uint256 public cancellationFee = 0.5 ether; // 0.5 $G

    bytes4 private constant INTERFACE_ID_ERC1155 = 0xd9b67a26;

    // ============ Structs ============

    struct Listing {
        address payable seller;
        address token;
        uint256 tokenId;
        address payToken;       // address(0) = native ETH
        uint256 pricePerUnit;
        uint256 amount;
        uint256 expiresAt;
        uint256 createdAt;
        bool isERC1155;
        bool isPrivate;
        address allowedBuyer;
    }

    struct Offer {
        address buyer;
        uint256 offerAmount;
        address payToken;
        uint256 quantity;
        uint256 expiresAt;
        bool accepted;
        bool canceled;
    }

    struct CollectionOffer {
        address collection;
        address offeror;
        uint256 offerPrice;
        address payToken;
        uint256 quantity;
        uint256 expiresAt;
        bool active;
    }

    struct Auction {
        address payable seller;
        address token;
        uint256 tokenId;
        address payToken;       // Only native ETH for auctions
        uint256 minBid;
        uint256 reservePrice;
        uint256 highestBid;
        address highestBidder;
        uint256 endTime;
        bool isERC1155;
        uint256 amount;
        bool reserveMet;
    }

    struct PaymentDetails {
        address token;
        uint256 tokenId;
        address payable seller;
        address payToken;
        uint256 totalPrice;
        address buyer;
        uint256 quantity;
        bool isERC1155;
    }

    // ============ Storage ============
    address public treasury;
    IERC20 public feeToken;    // ERC20 $G for platform fees

    uint256 public nextListId;
    uint256 public nextAuctionId;
    uint256 public nextCollectionOfferId;

    mapping(uint256 => Listing) public listings;
    mapping(uint256 => Offer[]) public offers;
    mapping(uint256 => Auction) public auctions;
    mapping(uint256 => CollectionOffer) public collectionOffers;
    mapping(address => mapping(address => mapping(uint256 => uint256[]))) public sellerListings;
    mapping(address => mapping(address => mapping(uint256 => uint256[]))) public sellerAuctions;
    mapping(address => bool) public verifiedCollections;
    mapping(address => bool) public blacklistedCollections;
    mapping(address => bool) public blacklistedUsers;
    mapping(address => uint256) public pendingWithdrawals;

    // Analytics
    uint256 public totalVolume;
    uint256 public totalFeesCollected;
    mapping(address => uint256) public collectionVolume;
    mapping(address => uint256) public collectionFloorPrice;

    // Collection offer tracking (V2)
    mapping(address => uint256[]) private collectionOfferIds;

    // ============ Events ============
    event Listed(address indexed seller, address indexed token, uint256 indexed tokenId, address payToken, uint256 pricePerUnit, uint256 amount, uint256 expiresAt);
    event AuctionCreated(address indexed seller, uint256 indexed auctionId, address indexed token, uint256 tokenId, uint256 minBid, uint256 endTime, uint256 amount);
    event Bought(address indexed buyer, address indexed seller, address indexed token, uint256 tokenId, address payToken, uint256 totalPrice, uint256 quantity);
    event BidPlaced(uint256 indexed auctionId, address indexed bidder, uint256 bidAmount);
    event BidRefunded(uint256 indexed auctionId, address indexed bidder, uint256 amount);
    event AuctionEnded(uint256 indexed auctionId, address indexed winner, uint256 finalBid);
    event Canceled(address indexed seller, uint256 indexed listId);
    event AuctionCanceled(address indexed seller, uint256 indexed auctionId);
    event OfferCreated(uint256 indexed listId, uint256 indexed offerId, address indexed buyer, uint256 amount, address payToken, uint256 quantity);
    event OfferAccepted(uint256 indexed listId, uint256 indexed offerId, address indexed buyer, uint256 amount, uint256 quantity);
    event OfferCancelled(uint256 indexed listId, uint256 indexed offerId, address buyer);
    event RoyaltyPaid(address indexed token, uint256 indexed tokenId, address indexed receiver, uint256 amount);
    event MarketFeePaid(address indexed token, uint256 indexed tokenId, uint256 amount);
    event CollectionOfferMade(uint256 indexed collectionOfferId, address indexed collection, address indexed offeror, uint256 offerPrice, uint256 quantity, uint256 expiresAt);
    event CollectionOfferAccepted(uint256 indexed collectionOfferId, uint256 indexed tokenId, address seller);
    event CollectionOfferCancelled(uint256 indexed collectionOfferId);
    event AuctionExtended(uint256 indexed auctionId, uint256 newEndTime);
    event CollectionVerified(address indexed collection);
    event CollectionBlacklisted(address indexed collection, bool blacklisted);
    event UserBlacklisted(address indexed user, bool blacklisted);
    event EmergencyWithdrawal(address indexed token, address indexed to, uint256 amount);
    event Withdrawal(address indexed user, uint256 amount);
    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event FeeTokenUpdated(address indexed oldToken, address indexed newToken);
    event ListingFeeUpdated(uint256 oldFee, uint256 newFee);

    // ============ Constructor ============

    constructor(address initialOwner, address _treasury, address _feeToken) Ownable(initialOwner) {
        require(initialOwner != address(0), "Invalid owner");
        require(_treasury != address(0), "Invalid treasury");
        require(_feeToken != address(0), "Invalid fee token");
        treasury = _treasury;
        feeToken = IERC20(_feeToken);
        nextListId = 1;
        nextAuctionId = 1;
        nextCollectionOfferId = 1;
    }

    // ============ Modifiers ============

    modifier notBlacklisted(address user) { require(!blacklistedUsers[user], "User blacklisted"); _; }
    modifier collectionNotBlacklisted(address collection) { require(!blacklistedCollections[collection], "Collection blacklisted"); _; }

    // ============ Admin ============

    function setTreasury(address newTreasury) public onlyOwner {
        require(newTreasury != address(0), "Invalid treasury");
        address old = treasury;
        treasury = newTreasury;
        emit TreasuryUpdated(old, newTreasury);
    }

    function setFeeToken(address _feeToken) external onlyOwner {
        require(_feeToken != address(0), "Invalid fee token");
        address old = address(feeToken);
        feeToken = IERC20(_feeToken);
        emit FeeTokenUpdated(old, _feeToken);
    }

    function setListingFee(uint256 _fee) external onlyOwner {
        uint256 old = listingFee;
        listingFee = _fee;
        emit ListingFeeUpdated(old, _fee);
    }

    function verifyCollection(address collection) external onlyOwner { verifiedCollections[collection] = true; emit CollectionVerified(collection); }
    function setCollectionBlacklist(address collection, bool bl) external onlyOwner { blacklistedCollections[collection] = bl; emit CollectionBlacklisted(collection, bl); }
    function setUserBlacklist(address user, bool bl) external onlyOwner { blacklistedUsers[user] = bl; emit UserBlacklisted(user, bl); }
    function pause() public onlyOwner { _pause(); }
    function unpause() public onlyOwner { _unpause(); }

    function withdraw() external nonReentrant {
        uint256 amount = pendingWithdrawals[msg.sender];
        require(amount > 0, "No funds");
        pendingWithdrawals[msg.sender] = 0;
        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "Withdrawal failed");
        emit Withdrawal(msg.sender, amount);
    }

    function emergencyWithdraw(address token, address to, uint256 amount) external onlyOwner {
        require(to != address(0), "Invalid recipient");
        emit EmergencyWithdrawal(token, to, amount);
        if (token == address(0)) {
            (bool success, ) = payable(to).call{value: amount}("");
            require(success, "Emergency withdrawal failed");
        } else {
            IERC20(token).safeTransfer(to, amount);
        }
    }

    // ============ Listings ============

    /// @notice List an NFT. Listing fee paid in ERC20 $G (must approve first).
    function listItem(
        address token, uint256 tokenId, address payToken,
        uint256 pricePerUnit, uint256 amount, uint256 expiresAt
    ) external whenNotPaused nonReentrant notBlacklisted(msg.sender) collectionNotBlacklisted(token) returns (uint256 listId) {
        // Pull $G listing fee
        if (listingFee > 0) {
            feeToken.safeTransferFrom(msg.sender, treasury, listingFee);
        }
        listId = _createListingLogic(token, tokenId, payToken, pricePerUnit, amount, expiresAt, false, address(0));
    }

    function listItemPrivate(
        address token, uint256 tokenId, address payToken,
        uint256 pricePerUnit, uint256 amount, uint256 expiresAt, address allowedBuyer
    ) external whenNotPaused nonReentrant notBlacklisted(msg.sender) collectionNotBlacklisted(token) returns (uint256 listId) {
        require(allowedBuyer != address(0), "Invalid buyer");
        if (listingFee > 0) {
            feeToken.safeTransferFrom(msg.sender, treasury, listingFee);
        }
        listId = _createListingLogic(token, tokenId, payToken, pricePerUnit, amount, expiresAt, true, allowedBuyer);
    }

    function _createListingLogic(
        address token, uint256 tokenId, address payToken,
        uint256 pricePerUnit, uint256 amount, uint256 expiresAt,
        bool isPrivate, address allowedBuyer
    ) internal returns (uint256 listId) {
        require(pricePerUnit > 0, "Price must be > 0");
        require(amount > 0, "Amount must be > 0");
        if (expiresAt != 0) require(expiresAt > block.timestamp, "Expiry in past");
        _escrowNFT(token, tokenId, amount);
        listId = nextListId++;
        listings[listId] = Listing({
            seller: payable(msg.sender), token: token, tokenId: tokenId,
            payToken: payToken, pricePerUnit: pricePerUnit, amount: amount,
            expiresAt: expiresAt, isERC1155: _isERC1155(token), createdAt: block.timestamp,
            isPrivate: isPrivate, allowedBuyer: allowedBuyer
        });
        sellerListings[msg.sender][token][tokenId].push(listId);
        emit Listed(msg.sender, token, tokenId, payToken, pricePerUnit, amount, expiresAt);
    }

    /// @notice Buy item. For native ETH payments, platform fee taken in $G from buyer (must approve).
    function buyItem(uint256 listId, uint256 quantity) external payable whenNotPaused nonReentrant notBlacklisted(msg.sender) {
        Listing storage L = listings[listId];
        require(L.pricePerUnit > 0, "Listing not active");
        require(quantity > 0 && quantity <= L.amount, "Invalid quantity");
        if (!L.isERC1155) require(quantity == 1, "ERC721 quantity must be 1");
        if (L.expiresAt != 0) require(block.timestamp <= L.expiresAt, "Listing expired");
        if (L.isPrivate) require(msg.sender == L.allowedBuyer, "Not allowed buyer");

        uint256 totalPrice = L.pricePerUnit * quantity;

        PaymentDetails memory d = PaymentDetails({
            token: L.token, tokenId: L.tokenId, seller: L.seller,
            payToken: L.payToken, totalPrice: totalPrice,
            buyer: msg.sender, quantity: quantity, isERC1155: L.isERC1155
        });

        if (d.isERC1155) L.amount -= quantity;
        if (L.amount == 0 || !d.isERC1155) _deleteListing(listId);

        _updateAnalytics(d.token, d.totalPrice, L.pricePerUnit);
        emit Bought(d.buyer, d.seller, d.token, d.tokenId, d.payToken, d.totalPrice, d.quantity);

        // Payment: platform fee in $G, rest in native/ERC20
        if (d.payToken == address(0)) {
            require(msg.value == d.totalPrice, "Incorrect value");
            _distributeNativePaymentWithGFee(d.token, d.tokenId, d.seller, d.totalPrice, msg.sender);
        } else {
            require(msg.value == 0, "Do not send native with ERC20");
            IERC20(d.payToken).safeTransferFrom(d.buyer, address(this), d.totalPrice);
            _distributeERC20PaymentWithGFee(d.token, d.tokenId, d.seller, d.payToken, d.totalPrice, msg.sender);
        }
        _releaseNFT(d.token, d.tokenId, d.buyer, d.quantity, d.isERC1155);
    }

    function cancelListing(uint256 listId) external nonReentrant {
        Listing storage L = listings[listId];
        require(L.seller == msg.sender, "Not seller");
        require(L.pricePerUnit > 0, "Not active");
        address token = L.token; uint256 tokenId = L.tokenId;
        uint256 amount = L.amount; bool isERC1155 = L.isERC1155;
        _deleteListing(listId);
        emit Canceled(msg.sender, listId);
        _releaseNFT(token, tokenId, msg.sender, amount, isERC1155);
    }

    // ============ Auctions ============

    function createAuction(
        address token, uint256 tokenId, address payToken,
        uint256 minBid, uint256 duration, uint256 amount
    ) external whenNotPaused nonReentrant notBlacklisted(msg.sender) collectionNotBlacklisted(token) returns (uint256 auctionId) {
        if (listingFee > 0) feeToken.safeTransferFrom(msg.sender, treasury, listingFee);
        require(minBid > 0, "Min bid > 0");
        require(duration >= MIN_LISTING_DURATION, "Duration too short");
        require(amount > 0, "Amount > 0");
        require(payToken == address(0), "Auctions only native");

        _escrowNFT(token, tokenId, amount);
        auctionId = nextAuctionId++;
        auctions[auctionId] = Auction({
            seller: payable(msg.sender), token: token, tokenId: tokenId,
            payToken: payToken, minBid: minBid, reservePrice: 0,
            highestBid: 0, highestBidder: address(0),
            endTime: block.timestamp + duration,
            isERC1155: _isERC1155(token), amount: amount, reserveMet: false
        });
        sellerAuctions[msg.sender][token][tokenId].push(auctionId);
        emit AuctionCreated(msg.sender, auctionId, token, tokenId, minBid, auctions[auctionId].endTime, amount);
    }

    function placeBid(uint256 auctionId) external payable whenNotPaused nonReentrant notBlacklisted(msg.sender) {
        Auction storage A = auctions[auctionId];
        require(A.endTime > block.timestamp, "Auction ended");
        require(msg.sender != A.seller, "Seller cannot bid");
        uint256 bidAmount = msg.value;
        require(bidAmount > A.highestBid, "Bid too low");
        if (A.highestBid == 0) { require(bidAmount >= A.minBid, "Below minimum"); }
        else {
            uint256 minInc = (A.highestBid * MIN_BID_INCREMENT_BPS) / 10000;
            require(bidAmount >= A.highestBid + minInc, "Increment too low");
        }
        if (A.endTime - block.timestamp < AUCTION_EXTENSION) {
            A.endTime = block.timestamp + AUCTION_EXTENSION;
            emit AuctionExtended(auctionId, A.endTime);
        }
        if (A.highestBidder != address(0)) {
            pendingWithdrawals[A.highestBidder] += A.highestBid;
            emit BidRefunded(auctionId, A.highestBidder, A.highestBid);
        }
        A.highestBidder = msg.sender;
        A.highestBid = bidAmount;
        if (A.reservePrice > 0 && A.highestBid >= A.reservePrice && !A.reserveMet) A.reserveMet = true;
        emit BidPlaced(auctionId, msg.sender, bidAmount);
    }

    function endAuction(uint256 auctionId) external nonReentrant {
        Auction storage A = auctions[auctionId];
        require(A.endTime <= block.timestamp, "Not ended");
        require(A.minBid > 0, "Invalid");
        _handleAuctionSettlement(auctionId, A.highestBid, A.reservePrice, A.seller, A.highestBidder, A.token, A.tokenId, A.amount, A.isERC1155);
    }

    function _handleAuctionSettlement(
        uint256 auctionId, uint256 finalPrice, uint256 reservePrice,
        address payable seller, address winner, address token,
        uint256 tokenId, uint256 amount, bool isERC1155
    ) internal {
        bool reserveMet = (reservePrice == 0) || (finalPrice >= reservePrice);
        _deleteAuction(auctionId);
        if (finalPrice > 0 && reserveMet) {
            _updateAnalytics(token, finalPrice, 0);
            emit AuctionEnded(auctionId, winner, finalPrice);
            _distributeNativePaymentWithGFee(token, tokenId, seller, finalPrice, winner);
            _releaseNFT(token, tokenId, winner, amount, isERC1155);
        } else {
            if (finalPrice > 0) { pendingWithdrawals[winner] += finalPrice; emit BidRefunded(auctionId, winner, finalPrice); }
            emit AuctionCanceled(seller, auctionId);
            _releaseNFT(token, tokenId, seller, amount, isERC1155);
        }
    }

    function cancelAuction(uint256 auctionId) external nonReentrant {
        Auction storage A = auctions[auctionId];
        require(A.seller == msg.sender, "Not seller");
        require(A.highestBid == 0, "Has bids");
        require(A.minBid > 0, "Not active");
        address token = A.token; uint256 tokenId = A.tokenId;
        uint256 amount = A.amount; bool isERC1155 = A.isERC1155;
        _deleteAuction(auctionId);
        emit AuctionCanceled(msg.sender, auctionId);
        _releaseNFT(token, tokenId, msg.sender, amount, isERC1155);
    }

    // ============ Collection Offers (V2) ============

    function makeCollectionOffer(address collection, uint256 quantity, uint256 duration)
        external payable whenNotPaused nonReentrant notBlacklisted(msg.sender) collectionNotBlacklisted(collection)
    {
        require(msg.value > 0, "Must have value");
        require(quantity > 0, "Quantity > 0");
        require(duration > 0 && duration <= 90 days, "Invalid duration");
        require(!_isERC1155(collection), "ERC721 only");

        uint256 expiryTime = block.timestamp + duration;
        uint256 offerId = nextCollectionOfferId++;
        collectionOffers[offerId] = CollectionOffer({
            collection: collection, offeror: msg.sender,
            offerPrice: msg.value, payToken: address(0),
            quantity: quantity, expiresAt: expiryTime, active: true
        });
        collectionOfferIds[collection].push(offerId);
        emit CollectionOfferMade(offerId, collection, msg.sender, msg.value, quantity, expiryTime);
    }

    function acceptCollectionOffer(address collection, uint256 tokenId, uint256 offerId)
        external whenNotPaused nonReentrant notBlacklisted(msg.sender) collectionNotBlacklisted(collection)
    {
        CollectionOffer storage offer = collectionOffers[offerId];
        require(offer.active, "Not active");
        require(offer.collection == collection, "Mismatch");
        require(block.timestamp <= offer.expiresAt, "Expired");
        require(offer.quantity > 0, "No quantity");
        require(IERC721(collection).ownerOf(tokenId) == msg.sender, "Not owner");
        require(
            IERC721(collection).getApproved(tokenId) == address(this) ||
            IERC721(collection).isApprovedForAll(msg.sender, address(this)),
            "Not approved"
        );

        uint256 salePrice = offer.offerPrice;
        address buyer = offer.offeror;
        unchecked { offer.quantity--; }
        if (offer.quantity == 0) offer.active = false;

        _updateAnalytics(collection, salePrice, 0);
        emit CollectionOfferAccepted(offerId, tokenId, msg.sender);

        IERC721(collection).safeTransferFrom(msg.sender, buyer, tokenId);
        _distributeNativePaymentWithGFee(collection, tokenId, payable(msg.sender), salePrice, buyer);
    }

    function cancelCollectionOffer(uint256 offerId) external nonReentrant {
        CollectionOffer storage offer = collectionOffers[offerId];
        require(offer.offeror == msg.sender, "Not offeror");
        require(offer.active, "Not active");
        uint256 refundAmount = offer.offerPrice * offer.quantity;
        offer.active = false;
        offer.quantity = 0;
        emit CollectionOfferCancelled(offerId);
        (bool success, ) = payable(msg.sender).call{value: refundAmount}("");
        require(success, "Refund failed");
    }

    function getCollectionOffers(address collection) external view returns (CollectionOffer[] memory) {
        uint256[] storage ids = collectionOfferIds[collection];
        uint256 count = 0;
        for (uint256 i = 0; i < ids.length; i++) {
            CollectionOffer storage o = collectionOffers[ids[i]];
            if (o.active && block.timestamp <= o.expiresAt && o.quantity > 0) count++;
        }
        CollectionOffer[] memory result = new CollectionOffer[](count);
        uint256 idx = 0;
        for (uint256 i = 0; i < ids.length; i++) {
            CollectionOffer storage o = collectionOffers[ids[i]];
            if (o.active && block.timestamp <= o.expiresAt && o.quantity > 0) { result[idx++] = o; }
        }
        return result;
    }

    // ============ Internal Helpers ============

    function _isERC1155(address token) internal view returns (bool) {
        uint256 size; assembly { size := extcodesize(token) }
        if (size == 0) return false;
        try IERC165(token).supportsInterface(INTERFACE_ID_ERC1155) returns (bool supported) { return supported; } catch { return false; }
    }

    function _updateAnalytics(address token, uint256 totalPrice, uint256 pricePerUnit) internal {
        totalVolume += totalPrice;
        collectionVolume[token] += totalPrice;
        totalFeesCollected += (totalPrice * MARKET_FEE_BPS) / MAX_BPS;
        if (pricePerUnit > 0 && (collectionFloorPrice[token] == 0 || pricePerUnit < collectionFloorPrice[token])) {
            collectionFloorPrice[token] = pricePerUnit;
        }
    }

    function _escrowNFT(address token, uint256 tokenId, uint256 amount) internal {
        uint256 size; assembly { size := extcodesize(token) }
        require(size > 0, "Not a contract");
        if (_isERC1155(token)) {
            require(IERC1155(token).balanceOf(msg.sender, tokenId) >= amount, "Insufficient");
            require(IERC1155(token).isApprovedForAll(msg.sender, address(this)), "Not approved");
            IERC1155(token).safeTransferFrom(msg.sender, address(this), tokenId, amount, "");
        } else {
            require(amount == 1, "ERC721 amount=1");
            require(IERC721(token).ownerOf(tokenId) == msg.sender, "Not owner");
            require(IERC721(token).getApproved(tokenId) == address(this) || IERC721(token).isApprovedForAll(msg.sender, address(this)), "Not approved");
            IERC721(token).safeTransferFrom(msg.sender, address(this), tokenId);
        }
    }

    function _releaseNFT(address token, uint256 tokenId, address receiver, uint256 amount, bool isERC1155) internal {
        if (isERC1155) { IERC1155(token).safeTransferFrom(address(this), receiver, tokenId, amount, ""); }
        else { IERC721(token).safeTransferFrom(address(this), receiver, tokenId); }
    }

    function _tryGetRoyalty(address token, uint256 tokenId, uint256 salePrice) internal view returns (address receiver, uint256 royaltyAmount) {
        try IERC165(token).supportsInterface(type(IERC2981).interfaceId) returns (bool supported) {
            if (!supported) return (address(0), 0);
        } catch { return (address(0), 0); }
        try IERC2981(token).royaltyInfo(tokenId, salePrice) returns (address r, uint256 amt) {
            uint256 cap = (salePrice * MAX_ROYALTY_BPS) / MAX_BPS;
            if (amt > cap) amt = cap;
            return (r, amt);
        } catch { return (address(0), 0); }
    }

    /// @notice Distribute native ETH payment with platform fee in ERC20 $G
    /// @param feePayer Address that pays the $G platform fee (buyer/winner)
    function _distributeNativePaymentWithGFee(
        address token, uint256 tokenId, address payable seller,
        uint256 totalPrice, address feePayer
    ) internal {
        (address royaltyReceiver, uint256 royaltyAmount) = _tryGetRoyalty(token, tokenId, totalPrice);
        uint256 feeAmount = (totalPrice * MARKET_FEE_BPS) / MAX_BPS;
        uint256 sellerAmount = totalPrice - royaltyAmount; // Seller gets full minus royalty (fee in $G)

        // Platform fee in ERC20 $G (nominal equivalent)
        if (feeAmount > 0) {
            feeToken.safeTransferFrom(feePayer, treasury, feeAmount);
            emit MarketFeePaid(token, tokenId, feeAmount);
        }

        // Royalty in native ETH
        if (royaltyAmount > 0 && royaltyReceiver != address(0)) {
            (bool rs, ) = payable(royaltyReceiver).call{value: royaltyAmount}("");
            require(rs, "Royalty failed");
            emit RoyaltyPaid(token, tokenId, royaltyReceiver, royaltyAmount);
        }

        // Seller payment in native ETH
        (bool ss, ) = seller.call{value: sellerAmount}("");
        require(ss, "Seller payment failed");
    }

    /// @notice Distribute ERC20 payment with platform fee in ERC20 $G
    function _distributeERC20PaymentWithGFee(
        address token, uint256 tokenId, address seller,
        address payToken, uint256 totalPrice, address feePayer
    ) internal {
        IERC20 payTokenContract = IERC20(payToken);
        (address royaltyReceiver, uint256 royaltyAmount) = _tryGetRoyalty(token, tokenId, totalPrice);
        uint256 feeAmount = (totalPrice * MARKET_FEE_BPS) / MAX_BPS;
        uint256 sellerAmount = totalPrice - royaltyAmount; // Fee taken in $G, not from payToken

        // Platform fee in $G
        if (feeAmount > 0) {
            feeToken.safeTransferFrom(feePayer, treasury, feeAmount);
            emit MarketFeePaid(token, tokenId, feeAmount);
        }

        // Royalty in payToken
        if (royaltyAmount > 0 && royaltyReceiver != address(0)) {
            payTokenContract.safeTransfer(royaltyReceiver, royaltyAmount);
            emit RoyaltyPaid(token, tokenId, royaltyReceiver, royaltyAmount);
        }

        // Seller in payToken
        payTokenContract.safeTransfer(seller, sellerAmount);
    }

    function _deleteListing(uint256 listId) internal {
        Listing memory L = listings[listId];
        _refundOffers(listId);
        uint256[] storage ids = sellerListings[L.seller][L.token][L.tokenId];
        for (uint i = 0; i < ids.length; i++) { if (ids[i] == listId) { ids[i] = ids[ids.length - 1]; ids.pop(); break; } }
        delete listings[listId];
    }

    function _deleteAuction(uint256 auctionId) internal {
        Auction memory A = auctions[auctionId];
        uint256[] storage ids = sellerAuctions[A.seller][A.token][A.tokenId];
        for (uint i = 0; i < ids.length; i++) { if (ids[i] == auctionId) { ids[i] = ids[ids.length - 1]; ids.pop(); break; } }
        delete auctions[auctionId];
    }

    function _refundOffers(uint256 listId) internal {
        Offer[] storage ofs = offers[listId];
        for (uint i = 0; i < ofs.length; i++) {
            Offer storage o = ofs[i];
            if (o.offerAmount > 0 && block.timestamp <= o.expiresAt && !o.accepted && !o.canceled) {
                uint256 amt = o.offerAmount;
                o.offerAmount = 0;
                if (o.payToken != address(0)) { IERC20(o.payToken).safeTransfer(o.buyer, amt); }
                emit OfferCancelled(listId, i, o.buyer);
            }
        }
        delete offers[listId];
    }
}
