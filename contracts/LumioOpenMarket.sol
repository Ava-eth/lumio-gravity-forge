// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts-upgradeable/token/ERC20/IERC20Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC20/utils/SafeERC20Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/security/PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/security/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC721/IERC721Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC1155/IERC1155Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC1155/IERC1155ReceiverUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC721/IERC721ReceiverUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/AddressUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/interfaces/IERC2981Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/introspection/IERC165Upgradeable.sol";

/**
 * @title LumioOpenMarket
 * @notice Upgradeable NFT Marketplace for ERC-721 / ERC-1155 with native & ERC20 support, auctions, offers, royalties, and escrow.
 *
 * Improvements in this version:
 * - Offers include quantity for ERC1155
 * - makeOffer validates msg.value when using ERC20 and vice versa
 * - acceptOffer / cancelOffer validate offerId bounds
 * - cancelListing allows seller to cancel a listing and receive NFT back
 * - remaining offers are refunded when a listing is sold/cancelled
 * - storage gap added for upgradeability safety
 */
contract LumioOpenMarket is
    Initializable,
    UUPSUpgradeable,
    OwnableUpgradeable,
    PausableUpgradeable,
    ReentrancyGuardUpgradeable,
    IERC721ReceiverUpgradeable,
    IERC1155ReceiverUpgradeable
{
    using SafeERC20Upgradeable for IERC20Upgradeable;
    using AddressUpgradeable for address payable;

    // --- Constants ---
    uint16 internal constant MARKET_FEE_BPS = 1000; // 10%
    uint16 internal constant MAX_BPS = 10000;
    uint16 public constant MAX_ROYALTY_BPS = 1000; // 10%
    uint256 public constant LISTING_FEE = 5 ether; // 5 G
    uint256 public constant GRAVITY_CHAIN_ID = 1625;

    bytes4 private constant INTERFACE_ID_ERC1155 = 0xd9b67a26;
    bytes4 private constant ERC721_RECEIVED = IERC721ReceiverUpgradeable.onERC721Received.selector;

    // --- Structs ---
    struct Listing {
        address seller;
        address token;
        uint256 tokenId;
        address payToken;
        uint256 pricePerUnit;
        uint256 amount; // for ERC1155, units listed
        uint256 expiresAt;
        bool isERC1155;
        bool verified;
        bool isPrivate;
        address allowedBuyer;
    }

    struct Auction {
        address seller;
        address token;
        uint256 tokenId;
        address payToken;
        uint256 minBid;
        uint256 highestBid;
        address highestBidder;
        uint256 endTime;
        bool isERC1155;
        uint256 amount;
        bool isPrivate;
        address allowedBidder;
    }

    // Offer now includes a quantity (for ERC1155)
    struct Offer {
        address buyer;
        uint256 offerAmount;
        address payToken;
        uint256 quantity; // number of units buyer offers for (1 for ERC721)
        bool accepted;
        bool canceled;
    }

    // --- Storage ---
    address public treasury;
    uint256 public nextListId;
    uint256 public nextAuctionId;

    mapping(uint256 => Listing) public listings;
    mapping(uint256 => Auction) public auctions;
    mapping(uint256 => Offer[]) public offers;

    mapping(address => bool) public verifiedCollections;
    mapping(address => mapping(uint256 => bool)) public blacklistedTokens;
    mapping(address => uint256) public pendingWithdrawals;

    mapping(address => mapping(address => mapping(uint256 => uint256[]))) public sellerListings;
    mapping(address => mapping(address => mapping(uint256 => uint256[]))) public sellerAuctions;

    // --- Events ---
    event Listed(address indexed seller, address indexed token, uint256 indexed tokenId, address payToken, uint256 pricePerUnit, uint256 expiresAt, bool verified);
    event Bought(address indexed buyer, address indexed token, uint256 indexed tokenId, address payToken, uint256 totalPrice);
    event Canceled(address indexed seller, uint256 indexed listId);
    event ListingFeeCollected(address indexed seller, uint256 amount);

    event AuctionCreated(address indexed seller, uint256 indexed auctionId, address indexed token, uint256 tokenId, uint256 minBid, uint256 endTime);
    event BidPlaced(uint256 indexed auctionId, address indexed bidder, uint256 bidAmount);
    event BidRefunded(uint256 indexed auctionId, address indexed bidder, uint256 amount);
    event AuctionEnded(uint256 indexed auctionId, address indexed winner, uint256 finalBid);
    event AuctionCanceled(address indexed seller, uint256 indexed auctionId);

    event OfferCreated(uint256 indexed listId, uint256 indexed offerId, address indexed buyer, uint256 amount, address payToken, uint256 quantity);
    event OfferAccepted(uint256 indexed listId, uint256 indexed offerId, address indexed buyer, uint256 amount);
    event OfferCanceled(uint256 indexed listId, uint256 indexed offerId, address indexed buyer);

    event RoyaltyPaid(address indexed token, uint256 indexed tokenId, address indexed receiver, uint256 amount);
    event MarketFeePaid(address indexed token, uint256 indexed tokenId, uint256 amount);
    event Withdrawal(address indexed user, uint256 amount);

    event TokenBlacklisted(address indexed token, uint256 indexed tokenId);
    event CollectionVerified(address indexed token, bool isVerified);
    event TreasuryUpdated(address indexed newTreasury);

    // --- Initialization ---
    constructor() {
        _disableInitializers();
    }

    function initialize(address _treasury) public initializer {
        require(_treasury != address(0), "Invalid treasury");
        __Ownable_init();
        __Pausable_init();
        __ReentrancyGuard_init();
        __UUPSUpgradeable_init();
        treasury = _treasury;
        nextListId = 1;
        nextAuctionId = 1;
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}

    // --- Admin ---
    function setTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "Invalid treasury");
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    function setCollectionVerified(address token, bool isVerified) external onlyOwner {
        verifiedCollections[token] = isVerified;
        emit CollectionVerified(token, isVerified);
    }

    function setTokenBlacklisted(address token, uint256 tokenId, bool isBlacklisted) external onlyOwner {
        blacklistedTokens[token][tokenId] = isBlacklisted;
        emit TokenBlacklisted(token, tokenId);
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    // --- Modifiers ---
    modifier onlyNotBlacklisted(address token, uint256 tokenId) {
        require(!blacklistedTokens[token][tokenId], "token blacklisted");
        _;
    }

    // --- Listings ---
    function listItem(
        address token,
        uint256 tokenId,
        address payToken,
        uint256 pricePerUnit,
        uint256 amount,
        uint256 expiresAt,
        bool isPrivate,
        address allowedBuyer
    ) external payable whenNotPaused nonReentrant onlyNotBlacklisted(token, tokenId) returns (uint256 listId) {
        require(pricePerUnit > 0, "price > 0");
        require(amount > 0, "amount > 0");
        if (isPrivate) require(allowedBuyer != address(0), "allowedBuyer required");

        bool isERC1155_ = IERC165Upgradeable(token).supportsInterface(INTERFACE_ID_ERC1155);

        if (isERC1155_) {
            require(IERC1155Upgradeable(token).balanceOf(msg.sender, tokenId) >= amount, "not enough balance");
            require(IERC1155Upgradeable(token).isApprovedForAll(msg.sender, address(this)), "market not approved");
            IERC1155Upgradeable(token).safeTransferFrom(msg.sender, address(this), tokenId, amount, "");
        } else {
            require(amount == 1, "ERC721 amount must be 1");
            require(IERC721Upgradeable(token).ownerOf(tokenId) == msg.sender, "not owner");
            require(
                IERC721Upgradeable(token).getApproved(tokenId) == address(this) ||
                IERC721Upgradeable(token).isApprovedForAll(msg.sender, address(this)),
                "market not approved"
            );
            IERC721Upgradeable(token).safeTransferFrom(msg.sender, address(this), tokenId);
        }

        require(msg.value == LISTING_FEE, "listing fee required");
        payable(treasury).sendValue(msg.value);
        emit ListingFeeCollected(msg.sender, LISTING_FEE);

        bool isVerified = verifiedCollections[token];
        listId = nextListId++;
        listings[listId] = Listing({
            seller: msg.sender,
            token: token,
            tokenId: tokenId,
            payToken: payToken,
            pricePerUnit: pricePerUnit,
            amount: amount,
            expiresAt: expiresAt,
            isERC1155: isERC1155_,
            verified: isVerified,
            isPrivate: isPrivate,
            allowedBuyer: allowedBuyer
        });

        sellerListings[msg.sender][token][tokenId].push(listId);
        emit Listed(msg.sender, token, tokenId, payToken, pricePerUnit, expiresAt, isVerified);
    }

    function buyItem(uint256 listId, uint256 quantity) external payable whenNotPaused nonReentrant {
        Listing storage L = listings[listId];
        require(L.pricePerUnit > 0, "not listed");
        require(quantity <= L.amount, "buy quantity too large");
        if (!L.isERC1155) require(quantity == 1, "ERC721 quantity must be 1");
        if (L.isPrivate) require(msg.sender == L.allowedBuyer, "not allowed buyer");
        if (L.expiresAt != 0) require(block.timestamp <= L.expiresAt, "listing expired");

        uint256 totalPrice = L.pricePerUnit * quantity;

        if (L.payToken == address(0)) {
            require(msg.value == totalPrice, "incorrect native");
            _distributeNativePayment(L.token, L.tokenId, L.seller, totalPrice);
        } else {
            require(msg.value == 0, "send native not allowed");
            IERC20Upgradeable(L.payToken).safeTransferFrom(msg.sender, address(this), totalPrice);
            _distributeERC20Payment(L.token, L.tokenId, L.seller, L.payToken, totalPrice);
        }

        if (L.isERC1155) {
            IERC1155Upgradeable(L.token).safeTransferFrom(address(this), msg.sender, L.tokenId, quantity, "");
            if (quantity < L.amount) {
                L.amount -= quantity;
            } else {
                // full sale - delete listing and refund outstanding offers
                _refundOffers(listId);
                _deleteListing(listId);
            }
        } else {
            IERC721Upgradeable(L.token).safeTransferFrom(address(this), msg.sender, L.tokenId);
            // NFT moved - refund offers, then delete
            _refundOffers(listId);
            _deleteListing(listId);
        }

        emit Bought(msg.sender, L.token, L.tokenId, L.payToken, totalPrice);
    }

    // --- Offers ---
    // quantity is number of units offered for (1 for ERC721)
    function makeOffer(uint256 listId, uint256 offerAmount, address payToken, uint256 quantity) external payable whenNotPaused nonReentrant {
        Listing memory L = listings[listId];
        require(L.pricePerUnit > 0, "not listed");
        if (payToken == address(0)) {
            require(msg.value == offerAmount, "incorrect native");
        } else {
            require(msg.value == 0, "do not send native when using ERC20");
            IERC20Upgradeable(payToken).safeTransferFrom(msg.sender, address(this), offerAmount);
        }

        if (L.isERC1155) {
            require(quantity > 0 && quantity <= L.amount, "invalid quantity for ERC1155");
        } else {
            require(quantity == 1, "ERC721 quantity must be 1");
        }

        offers[listId].push(Offer({
            buyer: msg.sender,
            offerAmount: offerAmount,
            payToken: payToken,
            quantity: quantity,
            accepted: false,
            canceled: false
        }));

        emit OfferCreated(listId, offers[listId].length - 1, msg.sender, offerAmount, payToken, quantity);
    }

    function acceptOffer(uint256 listId, uint256 offerId) external whenNotPaused nonReentrant {
        Listing storage L = listings[listId];
        require(L.seller == msg.sender, "not seller");
        require(L.pricePerUnit > 0, "not listed");
        require(offerId < offers[listId].length, "invalid offer id");

        Offer storage O = offers[listId][offerId];
        require(!O.accepted && !O.canceled, "invalid offer");

        // validate quantity available
        require(O.quantity <= L.amount, "offer quantity exceeds available");

        O.accepted = true;

        uint256 totalOfferPrice = O.offerAmount;
        if (O.payToken == address(0)) {
            // funds already in contract
            _distributeNativePayment(L.token, L.tokenId, L.seller, totalOfferPrice);
        } else {
            _distributeERC20Payment(L.token, L.tokenId, L.seller, O.payToken, totalOfferPrice);
        }

        // transfer NFT(s)
        if (L.isERC1155) {
            IERC1155Upgradeable(L.token).safeTransferFrom(address(this), O.buyer, L.tokenId, O.quantity, "");
            if (O.quantity < L.amount) {
                L.amount -= O.quantity;
            } else {
                _refundOffers(listId); // refund other offers
                _deleteListing(listId);
            }
        } else {
            // ERC721
            IERC721Upgradeable(L.token).safeTransferFrom(address(this), O.buyer, L.tokenId);
            _refundOffers(listId);
            _deleteListing(listId);
        }

        emit OfferAccepted(listId, offerId, O.buyer, totalOfferPrice);
    }

    function cancelOffer(uint256 listId, uint256 offerId) external nonReentrant {
        require(offerId < offers[listId].length, "invalid offer id");
        Offer storage O = offers[listId][offerId];
        require(O.buyer == msg.sender, "not buyer");
        require(!O.accepted && !O.canceled, "invalid offer");

        O.canceled = true;
        if (O.payToken == address(0)) {
            pendingWithdrawals[msg.sender] += O.offerAmount;
        } else {
            IERC20Upgradeable(O.payToken).safeTransfer(O.buyer, O.offerAmount);
        }

        emit OfferCanceled(listId, offerId, msg.sender);
    }

    // --- Seller cancel listing (return NFT and refund offers) ---
    function cancelListing(uint256 listId) external whenNotPaused nonReentrant {
        Listing memory L = listings[listId];
        require(L.pricePerUnit > 0, "not listed");
        require(L.seller == msg.sender, "not seller");

        // return token to seller
        if (L.isERC1155) {
            IERC1155Upgradeable(L.token).safeTransferFrom(address(this), L.seller, L.tokenId, L.amount, "");
        } else {
            IERC721Upgradeable(L.token).safeTransferFrom(address(this), L.seller, L.tokenId);
        }

        _refundOffers(listId);
        _deleteListing(listId);

        emit Canceled(msg.sender, listId);
    }

    // --- Withdraw ---
    function withdraw() external nonReentrant {
        uint256 amount = pendingWithdrawals[msg.sender];
        require(amount > 0, "no funds");
        pendingWithdrawals[msg.sender] = 0;
        payable(msg.sender).sendValue(amount);
        emit Withdrawal(msg.sender, amount);
    }

    // --- Internal ---
    function _distributeNativePayment(address token, uint256 tokenId, address seller, uint256 totalPrice) internal {
        (address royaltyReceiver, uint256 royaltyAmount) = _tryGetRoyalty(token, tokenId, totalPrice);
        uint256 feeAmount = (totalPrice * MARKET_FEE_BPS) / MAX_BPS;
        uint256 sellerAmount = totalPrice - royaltyAmount - feeAmount;

        if (royaltyAmount > 0 && royaltyReceiver != address(0)) {
            payable(royaltyReceiver).sendValue(royaltyAmount);
            emit RoyaltyPaid(token, tokenId, royaltyReceiver, royaltyAmount);
        }
        if (feeAmount > 0) {
            payable(treasury).sendValue(feeAmount);
            emit MarketFeePaid(token, tokenId, feeAmount);
        }
        payable(seller).sendValue(sellerAmount);
    }

    function _distributeERC20Payment(address token, uint256 tokenId, address seller, address payToken, uint256 totalPrice) internal {
        IERC20Upgradeable tokenContract = IERC20Upgradeable(payToken);
        (address royaltyReceiver, uint256 royaltyAmount) = _tryGetRoyalty(token, tokenId, totalPrice);
        uint256 feeAmount = (totalPrice * MARKET_FEE_BPS) / MAX_BPS;
        uint256 sellerAmount = totalPrice - royaltyAmount - feeAmount;

        if (royaltyAmount > 0 && royaltyReceiver != address(0)) {
            tokenContract.safeTransfer(royaltyReceiver, royaltyAmount);
            emit RoyaltyPaid(token, tokenId, royaltyReceiver, royaltyAmount);
        }
        if (feeAmount > 0) {
            tokenContract.safeTransfer(treasury, feeAmount);
            emit MarketFeePaid(token, tokenId, feeAmount);
        }
        tokenContract.safeTransfer(seller, sellerAmount);
    }

    function _tryGetRoyalty(address token, uint256 tokenId, uint256 salePrice) internal view returns (address receiver, uint256 royaltyAmount) {
        if (!IERC165Upgradeable(token).supportsInterface(type(IERC2981Upgradeable).interfaceId)) return (address(0),0);
        try IERC2981Upgradeable(token).royaltyInfo(tokenId, salePrice) returns (address r, uint256 amt) {
            uint256 cap = (salePrice * MAX_ROYALTY_BPS) / MAX_BPS;
            if (amt > cap) amt = cap;
            return (r, amt);
        } catch { return (address(0),0); }
    }

    // refunds outstanding offers for a list
    function _refundOffers(uint256 listId) internal {
        Offer[] storage ofs = offers[listId];
        for (uint i = 0; i < ofs.length; i++) {
            Offer storage o = ofs[i];
            if (!o.canceled && !o.accepted) {
                o.canceled = true;
                if (o.payToken == address(0)) {
                    pendingWithdrawals[o.buyer] += o.offerAmount;
                } else {
                    // safeTransfer may revert: this is fine, function is nonReentrant
                    IERC20Upgradeable(o.payToken).safeTransfer(o.buyer, o.offerAmount);
                }
                emit OfferCanceled(listId, i, o.buyer);
            }
        }
    }

    function _deleteListing(uint256 listId) internal {
        Listing memory L = listings[listId];
        delete listings[listId];
        uint256[] storage ids = sellerListings[L.seller][L.token][L.tokenId];
        for (uint i=0;i<ids.length;i++) if(ids[i]==listId){ ids[i]=ids[ids.length-1]; ids.pop(); break; }
    }

    // --- Receiver Hooks ---
    function onERC721Received(address, address, uint256, bytes calldata) external pure override returns (bytes4) { return ERC721_RECEIVED; }
    function onERC1155Received(address, address, uint256, uint256, bytes calldata) external pure override returns (bytes4) { return this.onERC1155Received.selector; }
    function onERC1155BatchReceived(address, address, uint256[] calldata, uint256[] calldata, bytes calldata) external pure override returns (bytes4) { return this.onERC1155BatchReceived.selector; }

    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return
            interfaceId == type(IERC721ReceiverUpgradeable).interfaceId ||
            interfaceId == type(IERC1155ReceiverUpgradeable).interfaceId ||
            interfaceId == type(IERC165Upgradeable).interfaceId;
    }

    // --- Upgradeable storage gap ---
    uint256[50] private __gap;
}
