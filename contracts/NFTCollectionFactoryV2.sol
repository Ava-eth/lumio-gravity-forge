// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/common/ERC2981.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

/// @title NFT Collection Factory V2
/// @notice Deploys new NFT collections with advanced features (soulbound, bulk ops, burn)
/// @dev Clean implementation with batch operations and transfer controls
/// @custom:security-contact security@zeropulse.io
contract NFTsCollectionFactoryV2 is Ownable, ReentrancyGuard {
    using Strings for uint256;
    
    // ============ State Variables ============
    address[] public deployedCollections;
    address public treasury;

    // Platform fees (owner adjustable)
    uint256 public deploymentFee = 50 ether;
    uint256 public collectionFee = 500 ether;
    uint256 public nftFee = 50 ether;

    // ============ Events ============
    event CollectionDeployed(
        address indexed collection,
        address indexed deployer,
        string name,
        string symbol,
        bool transferable
    );
    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event TreasuryWithdrawn(address indexed treasury, uint256 amount);
    event FeesUpdated(uint256 deployFee, uint256 collFee, uint256 nftFee);
    event RefundProcessed(address indexed user, uint256 amount, bool success);

    // ============ Custom Errors ============
    error InvalidTreasuryAddress();
    error InsufficientFee(uint256 required, uint256 provided);
    error RoyaltyTooHigh(uint96 royalty);
    error NoFundsAvailable();
    error WithdrawFailed();
    error NotAuthorized();
    error InvalidMintFee(uint256 expected, uint256 provided);

    // ============ Constructor ============
    constructor(address _initialTreasury) Ownable(msg.sender) {
        if (_initialTreasury == address(0)) revert InvalidTreasuryAddress();
        treasury = _initialTreasury;
        emit TreasuryUpdated(address(0), _initialTreasury);
    }

    // ============ Admin Functions ============
    
    /// @notice Update platform fees (owner only)
    /// @param _deployFee New deployment fee
    /// @param _collFee New collection fee
    /// @param _nftFee New NFT mint fee
    function setFees(
        uint256 _deployFee,
        uint256 _collFee,
        uint256 _nftFee
    ) external onlyOwner {
        deploymentFee = _deployFee;
        collectionFee = _collFee;
        nftFee = _nftFee;
        
        emit FeesUpdated(_deployFee, _collFee, _nftFee);
    }
    
    /// @notice Update treasury address (owner only)
    /// @param _treasury New treasury address
    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert InvalidTreasuryAddress();
        
        address oldTreasury = treasury;
        treasury = _treasury;
        
        emit TreasuryUpdated(oldTreasury, _treasury);
    }

    /// @notice Withdraw all collected platform fees to treasury
    /// @dev Can be called by owner or treasury address
    function withdrawTreasury() external nonReentrant {
        if (msg.sender != owner() && msg.sender != treasury) {
            revert NotAuthorized();
        }
        
        uint256 balance = address(this).balance;
        if (balance == 0) revert NoFundsAvailable();
        
        (bool success, ) = payable(treasury).call{value: balance}("");
        if (!success) revert WithdrawFailed();
        
        emit TreasuryWithdrawn(treasury, balance);
    }

    // ============ Collection Deployment ============
    
    /// @notice Deploy a new NFT collection with transfer control
    /// @param _name Collection name
    /// @param _symbol Collection symbol
    /// @param _baseURI Base URI for token metadata
    /// @param _royaltyFee Royalty fee in basis points (max 10000 = 100%)
    /// @param _royaltyReceiver Address to receive royalties
    /// @param _mintPrice Price per NFT mint
    /// @param _maxSupply Maximum supply of NFTs
    /// @param _transferable Whether NFTs can be transferred (false = soulbound)
    function createCollection(
        string memory _name,
        string memory _symbol,
        string memory _baseURI,
        uint96 _royaltyFee,
        address _royaltyReceiver,
        uint256 _mintPrice,
        uint256 _maxSupply,
        bool _transferable
    ) external payable nonReentrant {
        uint256 requiredFee = deploymentFee + collectionFee;
        
        if (msg.value < requiredFee) {
            revert InsufficientFee(requiredFee, msg.value);
        }
        if (_royaltyFee > 10000) {
            revert RoyaltyTooHigh(_royaltyFee);
        }

        // Deploy new NFT collection
        NFTCollectionV2 newCollection = new NFTCollectionV2(
            _name,
            _symbol,
            _baseURI,
            _royaltyFee,
            _royaltyReceiver,
            msg.sender,
            _mintPrice,
            _maxSupply,
            address(this),
            _transferable
        );

        deployedCollections.push(address(newCollection));
        emit CollectionDeployed(address(newCollection), msg.sender, _name, _symbol, _transferable);

        // Refund excess payment
        if (msg.value > requiredFee) {
            uint256 refundAmount = msg.value - requiredFee;
            (bool refundSuccess, ) = payable(msg.sender).call{value: refundAmount}("");
            emit RefundProcessed(msg.sender, refundAmount, refundSuccess);
        }
    }

    /// @notice Collect batch mint fees from NFT collections
    /// @param _amount Number of NFTs being minted
    function collectMintFees(uint256 _amount) external payable nonReentrant {
        uint256 expectedFee = nftFee * _amount;
        if (msg.value != expectedFee) {
            revert InvalidMintFee(expectedFee, msg.value);
        }
        // Fees remain in factory until withdrawn
    }

    // ============ View Functions ============
    
    /// @notice Get all deployed collections
    /// @return Array of deployed collection addresses
    function getDeployedCollections() external view returns (address[] memory) {
        return deployedCollections;
    }
    
    /// @notice Get the number of deployed collections
    /// @return Number of collections
    function getDeployedCollectionsCount() external view returns (uint256) {
        return deployedCollections.length;
    }
}

// ===============================================================
// ============ NFT Collection Contract V2 =======================
// ===============================================================

/// @title NFT Collection V2
/// @notice Advanced NFT collection with soulbound support, bulk ops, and burn
/// @dev Supports both transferable and non-transferable (soulbound) NFTs
/// @custom:security-contact security@zeropulse.io
contract NFTCollectionV2 is ERC721, ERC2981, Ownable, ReentrancyGuard {
    using Strings for uint256;
    
    // ============ State Variables ============
    string private baseURI_;
    uint256 public tokenCounter;
    uint256 public mintPrice;
    uint256 public immutable maxSupply;
    bool public mintEnabled;
    bool public whitelistEnabled;
    bool public immutable transferable; // Soulbound toggle
    address public immutable factory;

    uint256 public constant MAX_OWNER_MINT = 20;
    uint256 public constant MAX_MINT_PER_TX = 20;
    uint256 public ownerMintedCount;

    mapping(address => bool) public whitelist;
    mapping(uint256 => bool) private _burned; // Track burned tokens

    // ============ Events ============
    event MintStateUpdated(bool enabled);
    event WhitelistStateUpdated(bool enabled);
    event BaseURIUpdated(string newBaseURI);
    event WhitelistUpdated(address indexed account, bool whitelisted);
    event BulkWhitelistUpdated(uint256 count);
    event NFTMinted(address indexed minter, uint256 indexed tokenId, uint256 mintPrice);
    event BulkMinted(address indexed minter, uint256 startTokenId, uint256 amount);
    event NFTBurned(address indexed owner, uint256 indexed tokenId);
    event BulkBurned(address indexed owner, uint256[] tokenIds);
    event Withdrawn(address indexed to, uint256 amount);
    event RefundProcessed(address indexed user, uint256 amount, bool success);
    event MintPriceUpdated(uint256 oldPrice, uint256 newPrice);
    event RoyaltyUpdated(address receiver, uint96 feeNumerator);
    event TransferableStatusUpdated(bool transferable);

    // ============ Custom Errors ============
    error MintingDisabled();
    error InvalidAmount();
    error ExceedsMaxPerTransaction(uint256 amount, uint256 max);
    error ExceedsMaxSupply(uint256 requested, uint256 available);
    error NotWhitelisted();
    error InsufficientPayment(uint256 required, uint256 provided);
    error PlatformFeeTransferFailed();
    error ExceedsOwnerMintCap(uint256 requested, uint256 remaining);
    error NoBalance();
    error WithdrawFailed();
    error TokenDoesNotExist(uint256 tokenId);
    error EmptyArray();
    error ArrayLengthMismatch();
    error TransfersDisabled(); // Soulbound error
    error NotTokenOwner();
    error TokenAlreadyBurned(uint256 tokenId);

    // ============ Constructor ============
    constructor(
        string memory _name,
        string memory _symbol,
        string memory initialBaseURI,
        uint96 _royaltyFee,
        address _royaltyReceiver,
        address initialOwner,
        uint256 _mintPrice,
        uint256 _maxSupply,
        address _factory,
        bool _transferable
    ) ERC721(_name, _symbol) Ownable(initialOwner) {
        require(_factory != address(0), "Invalid factory");
        baseURI_ = initialBaseURI;
        _setDefaultRoyalty(_royaltyReceiver, _royaltyFee);
        mintPrice = _mintPrice;
        maxSupply = _maxSupply;
        mintEnabled = false;
        whitelistEnabled = false;
        factory = _factory;
        transferable = _transferable; // Set at deployment, immutable
        
        emit TransferableStatusUpdated(_transferable);
    }

    // ============ Transfer Override (Soulbound Logic) ============
    
    /// @notice Override transfer to enforce soulbound logic
    /// @dev If transferable=false, only allow minting and burning
    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal virtual override returns (address) {
        address from = _ownerOf(tokenId);
        
        // Allow minting (from == address(0))
        // Allow burning (to == address(0))
        // Block transfers if not transferable
        if (from != address(0) && to != address(0) && !transferable) {
            revert TransfersDisabled();
        }
        
        return super._update(to, tokenId, auth);
    }

    // ============ Minting Functions ============
    
    /// @notice Mint NFTs (paid by user)
    /// @param amount Number of NFTs to mint
    function mint(uint256 amount) external payable nonReentrant {
        if (!mintEnabled) revert MintingDisabled();
        if (amount == 0) revert InvalidAmount();
        if (amount > MAX_MINT_PER_TX) {
            revert ExceedsMaxPerTransaction(amount, MAX_MINT_PER_TX);
        }
        if (tokenCounter + amount > maxSupply) {
            revert ExceedsMaxSupply(amount, maxSupply - tokenCounter);
        }
        if (whitelistEnabled && !whitelist[msg.sender]) {
            revert NotWhitelisted();
        }

        uint256 factoryFee = NFTsCollectionFactoryV2(factory).nftFee() * amount;
        uint256 totalUserCost = (mintPrice * amount) + factoryFee;
        
        if (msg.value < totalUserCost) {
            revert InsufficientPayment(totalUserCost, msg.value);
        }

        // Pay platform fee once (batch)
        (bool feeSent, ) = factory.call{value: factoryFee}(
            abi.encodeWithSignature("collectMintFees(uint256)", amount)
        );
        if (!feeSent) revert PlatformFeeTransferFailed();

        uint256 startTokenId = tokenCounter;
        
        unchecked {
            for (uint256 i = 0; i < amount; ++i) {
                uint256 currentTokenId = startTokenId + i;
                _safeMint(msg.sender, currentTokenId);
            }
            tokenCounter = startTokenId + amount;
        }

        emit BulkMinted(msg.sender, startTokenId, amount);

        if (msg.value > totalUserCost) {
            uint256 refundAmount;
            unchecked {
                refundAmount = msg.value - totalUserCost;
            }
            (bool refundSuccess, ) = payable(msg.sender).call{value: refundAmount}("");
            emit RefundProcessed(msg.sender, refundAmount, refundSuccess);
        }
    }

    /// @notice Owner can mint without paying mint or platform fees
    /// @param to Address to mint to
    /// @param amount Number of NFTs to mint
    function ownerMint(address to, uint256 amount) external onlyOwner nonReentrant {
        if (tokenCounter + amount > maxSupply) {
            revert ExceedsMaxSupply(amount, maxSupply - tokenCounter);
        }
        
        uint256 remaining = MAX_OWNER_MINT - ownerMintedCount;
        if (amount > remaining) {
            revert ExceedsOwnerMintCap(amount, remaining);
        }

        ownerMintedCount += amount;
        uint256 startTokenId = tokenCounter;
        
        unchecked {
            for (uint256 i = 0; i < amount; ++i) {
                uint256 currentTokenId = startTokenId + i;
                _safeMint(to, currentTokenId);
            }
            tokenCounter = startTokenId + amount;
        }

        emit BulkMinted(to, startTokenId, amount);
    }

    /// @notice Bulk airdrop to multiple addresses (owner only, free)
    /// @param recipients Array of recipient addresses
    /// @param amounts Array of amounts to mint for each recipient
    function bulkAirdrop(address[] calldata recipients, uint256[] calldata amounts) 
        external 
        onlyOwner 
        nonReentrant 
    {
        if (recipients.length == 0) revert EmptyArray();
        if (recipients.length != amounts.length) revert ArrayLengthMismatch();
        
        uint256 totalAmount = 0;
        for (uint256 i = 0; i < amounts.length; ++i) {
            totalAmount += amounts[i];
        }
        
        if (tokenCounter + totalAmount > maxSupply) {
            revert ExceedsMaxSupply(totalAmount, maxSupply - tokenCounter);
        }
        
        uint256 remaining = MAX_OWNER_MINT - ownerMintedCount;
        if (totalAmount > remaining) {
            revert ExceedsOwnerMintCap(totalAmount, remaining);
        }

        ownerMintedCount += totalAmount;
        uint256 currentTokenId = tokenCounter;
        
        unchecked {
            for (uint256 i = 0; i < recipients.length; ++i) {
                uint256 recipientStart = currentTokenId;
                for (uint256 j = 0; j < amounts[i]; ++j) {
                    _safeMint(recipients[i], currentTokenId);
                    ++currentTokenId;
                }
                emit BulkMinted(recipients[i], recipientStart, amounts[i]);
            }
            tokenCounter = currentTokenId;
        }
    }

    // ============ Burn Functions ============
    
    /// @notice Burn a single NFT (owner only)
    /// @param tokenId Token ID to burn
    function burn(uint256 tokenId) external {
        if (_ownerOf(tokenId) != msg.sender && msg.sender != owner()) {
            revert NotTokenOwner();
        }
        if (_burned[tokenId]) {
            revert TokenAlreadyBurned(tokenId);
        }
        
        _burned[tokenId] = true;
        _burn(tokenId);
        
        emit NFTBurned(msg.sender, tokenId);
    }

    /// @notice Burn multiple NFTs in one transaction
    /// @param tokenIds Array of token IDs to burn
    function bulkBurn(uint256[] calldata tokenIds) external {
        if (tokenIds.length == 0) revert EmptyArray();
        
        for (uint256 i = 0; i < tokenIds.length; ++i) {
            uint256 tokenId = tokenIds[i];
            
            if (_ownerOf(tokenId) != msg.sender && msg.sender != owner()) {
                revert NotTokenOwner();
            }
            if (_burned[tokenId]) {
                revert TokenAlreadyBurned(tokenId);
            }
            
            _burned[tokenId] = true;
            _burn(tokenId);
        }
        
        emit BulkBurned(msg.sender, tokenIds);
    }

    /// @notice Withdraw collected funds (creator's revenue)
    function withdraw() external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        if (balance == 0) revert NoBalance();
        
        (bool success, ) = payable(owner()).call{value: balance}("");
        if (!success) revert WithdrawFailed();
        
        emit Withdrawn(owner(), balance);
    }

    // ============ Admin Controls ============
    
    /// @notice Set new base URI for token metadata
    /// @param newURI The new base URI
    function setBaseURI(string memory newURI) external onlyOwner {
        baseURI_ = newURI;
        emit BaseURIUpdated(newURI);
    }

    /// @notice Toggle minting on/off
    /// @param enabled Whether minting should be enabled
    function toggleMinting(bool enabled) external onlyOwner {
        mintEnabled = enabled;
        emit MintStateUpdated(enabled);
    }

    /// @notice Toggle whitelist requirement
    /// @param enabled Whether whitelist should be enabled
    function toggleWhitelist(bool enabled) external onlyOwner {
        whitelistEnabled = enabled;
        emit WhitelistStateUpdated(enabled);
    }

    /// @notice Update whitelist status for an address
    /// @param account Address to update
    /// @param allowed Whether the address should be whitelisted
    function updateWhitelist(address account, bool allowed) external onlyOwner {
        whitelist[account] = allowed;
        emit WhitelistUpdated(account, allowed);
    }

    /// @notice Bulk update whitelist for multiple addresses
    /// @param accounts Array of addresses to update
    /// @param allowed Whether addresses should be whitelisted
    function bulkUpdateWhitelist(address[] calldata accounts, bool allowed) external onlyOwner {
        if (accounts.length == 0) revert EmptyArray();
        
        unchecked {
            for (uint256 i = 0; i < accounts.length; ++i) {
                whitelist[accounts[i]] = allowed;
                emit WhitelistUpdated(accounts[i], allowed);
            }
        }
        
        emit BulkWhitelistUpdated(accounts.length);
    }

    /// @notice Batch whitelist with individual status per address
    /// @param accounts Array of addresses
    /// @param statuses Array of whitelist statuses (true/false)
    function batchWhitelistWithStatus(
        address[] calldata accounts, 
        bool[] calldata statuses
    ) external onlyOwner {
        if (accounts.length == 0) revert EmptyArray();
        if (accounts.length != statuses.length) revert ArrayLengthMismatch();
        
        unchecked {
            for (uint256 i = 0; i < accounts.length; ++i) {
                whitelist[accounts[i]] = statuses[i];
                emit WhitelistUpdated(accounts[i], statuses[i]);
            }
        }
        
        emit BulkWhitelistUpdated(accounts.length);
    }

    /// @notice Set new mint price
    /// @param newPrice New price per NFT
    function setMintPrice(uint256 newPrice) external onlyOwner {
        uint256 oldPrice = mintPrice;
        mintPrice = newPrice;
        emit MintPriceUpdated(oldPrice, newPrice);
    }

    /// @notice Update royalty info
    /// @param receiver New royalty receiver address
    /// @param feeNumerator New royalty fee in basis points (max 10000)
    function setRoyaltyInfo(address receiver, uint96 feeNumerator) external onlyOwner {
        _setDefaultRoyalty(receiver, feeNumerator);
        emit RoyaltyUpdated(receiver, feeNumerator);
    }

    // ============ Metadata Functions ============
    
    /// @notice Internal base URI getter
    function _baseURI() internal view override returns (string memory) {
        return baseURI_;
    }

    /// @notice Public base URI getter
    function baseURI() external view returns (string memory) {
        return baseURI_;
    }

    /// @notice Get token URI with .json extension
    function tokenURI(uint256 tokenId)
        public
        view
        virtual
        override
        returns (string memory)
    {
        if (_ownerOf(tokenId) == address(0) || _burned[tokenId]) {
            revert TokenDoesNotExist(tokenId);
        }
        
        string memory base = _baseURI();
        if (bytes(base).length == 0) {
            return "";
        }
        
        return string.concat(base, tokenId.toString(), ".json");
    }

    // ============ View Functions ============
    
    /// @notice Get total number of tokens minted
    function totalSupply() external view returns (uint256) {
        return tokenCounter;
    }

    /// @notice Get remaining supply available for minting
    function remainingSupply() external view returns (uint256) {
        return maxSupply - tokenCounter;
    }

    /// @notice Get balance of contract
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }

    /// @notice Check if a token has been burned
    function isBurned(uint256 tokenId) external view returns (bool) {
        return _burned[tokenId];
    }

    /// @notice Check whitelist status for multiple addresses
    function bulkCheckWhitelist(address[] calldata accounts) 
        external 
        view 
        returns (bool[] memory) 
    {
        bool[] memory statuses = new bool[](accounts.length);
        for (uint256 i = 0; i < accounts.length; ++i) {
            statuses[i] = whitelist[accounts[i]];
        }
        return statuses;
    }

    /// @notice Check if multiple token IDs exist and are not burned
    function bulkTokenExists(uint256[] calldata tokenIds) 
        external 
        view 
        returns (bool[] memory) 
    {
        bool[] memory exists = new bool[](tokenIds.length);
        for (uint256 i = 0; i < tokenIds.length; ++i) {
            exists[i] = _ownerOf(tokenIds[i]) != address(0) && !_burned[tokenIds[i]];
        }
        return exists;
    }

    /// @notice Get owners of multiple tokens
    function bulkOwnerOf(uint256[] calldata tokenIds) 
        external 
        view 
        returns (address[] memory) 
    {
        address[] memory owners = new address[](tokenIds.length);
        for (uint256 i = 0; i < tokenIds.length; ++i) {
            owners[i] = _burned[tokenIds[i]] ? address(0) : _ownerOf(tokenIds[i]);
        }
        return owners;
    }

    // ============ Interface Support ============
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC2981)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
