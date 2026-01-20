// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/common/ERC2981.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

/// @title NFT Collection Factory V3
/// @notice Deploys NFT collections with multi-phase minting (OG, WL, Public, Custom phases)
/// @dev Supports unlimited mint phases with individual pricing, timing, and allowlists
/// @custom:security-contact security@lumio.markets
contract NFTsCollectionFactoryV3 is Ownable, ReentrancyGuard {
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
    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert InvalidTreasuryAddress();
        address oldTreasury = treasury;
        treasury = _treasury;
        emit TreasuryUpdated(oldTreasury, _treasury);
    }

    /// @notice Withdraw all collected platform fees to treasury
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
    
    /// @notice Deploy a new NFT collection with multi-phase minting support
    /// @param _name Collection name
    /// @param _symbol Collection symbol
    /// @param _baseURI Base URI for token metadata
    /// @param _royaltyFee Royalty fee in basis points (max 10000 = 100%)
    /// @param _royaltyReceiver Address to receive royalties
    /// @param _maxSupply Maximum supply of NFTs
    /// @param _transferable Whether NFTs can be transferred (false = soulbound)
    function createCollection(
        string memory _name,
        string memory _symbol,
        string memory _baseURI,
        uint96 _royaltyFee,
        address _royaltyReceiver,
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

        // Deploy new NFT collection with multi-phase support
        NFTCollectionV3 newCollection = new NFTCollectionV3(
            _name,
            _symbol,
            _baseURI,
            _royaltyFee,
            _royaltyReceiver,
            msg.sender,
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
    function collectMintFees(uint256 _amount) external payable nonReentrant {
        uint256 expectedFee = nftFee * _amount;
        if (msg.value != expectedFee) {
            revert InvalidMintFee(expectedFee, msg.value);
        }
    }

    // ============ View Functions ============
    
    function getDeployedCollections() external view returns (address[] memory) {
        return deployedCollections;
    }
    
    function getDeployedCollectionsCount() external view returns (uint256) {
        return deployedCollections.length;
    }
}

// ===============================================================
// ============ NFT Collection Contract V3 =======================
// ===============================================================

/// @title NFT Collection V3
/// @notice Advanced NFT collection with multi-phase minting support
/// @dev Supports unlimited mint phases (OG, WL, Public, Custom) with individual settings
contract NFTCollectionV3 is ERC721, ERC2981, Ownable, ReentrancyGuard {
    using Strings for uint256;
    
    // ============ Phase Configuration ============
    struct MintPhase {
        string name;           // Phase name (e.g., "OG", "Whitelist", "Public")
        uint256 price;         // Mint price for this phase
        uint256 maxPerWallet;  // Max mints per wallet (0 = unlimited)
        uint256 maxSupply;     // Max mints in this phase (0 = unlimited, uses global max)
        uint256 startTime;     // Unix timestamp when phase starts (0 = immediate)
        uint256 endTime;       // Unix timestamp when phase ends (0 = never)
        bool requiresAllowlist; // Whether allowlist is required
        bool active;           // Whether phase is currently active
        uint256 minted;        // Total minted in this phase
    }

    // ============ State Variables ============
    string private baseURI_;
    uint256 public tokenCounter;
    uint256 public immutable maxSupply;
    bool public immutable transferable;
    address public immutable factory;

    uint256 public constant MAX_OWNER_MINT = 100;  // Increased for V3
    uint256 public constant MAX_MINT_PER_TX = 20;
    uint256 public ownerMintedCount;

    // Global minting controls
    bool public mintingPaused;                    // Emergency pause all minting
    uint256 public globalMaxPerWallet;            // Global max per wallet (0 = unlimited)
    mapping(address => uint256) public totalMintedByWallet; // Track total mints per wallet across all phases

    // Phase management
    MintPhase[] public phases;
    mapping(uint256 => mapping(address => bool)) public phaseAllowlist;  // phaseId => address => allowed
    mapping(uint256 => mapping(address => uint256)) public phaseMintCount; // phaseId => address => count
    
    // Burned tokens tracking
    mapping(uint256 => bool) private _burned;

    // ============ Events ============
    event PhaseCreated(uint256 indexed phaseId, string name, uint256 price, bool requiresAllowlist);
    event PhaseUpdated(uint256 indexed phaseId, string name, uint256 price, uint256 maxPerWallet);
    event PhaseStatusChanged(uint256 indexed phaseId, bool active);
    event AllowlistUpdated(uint256 indexed phaseId, address indexed account, bool allowed);
    event BulkAllowlistUpdated(uint256 indexed phaseId, uint256 count);
    event NFTMinted(address indexed minter, uint256 indexed tokenId, uint256 indexed phaseId, uint256 price);
    event BulkMinted(address indexed minter, uint256 startTokenId, uint256 amount, uint256 indexed phaseId);
    event NFTBurned(address indexed owner, uint256 indexed tokenId);
    event BulkBurned(address indexed owner, uint256[] tokenIds);
    event Withdrawn(address indexed to, uint256 amount);
    event RefundProcessed(address indexed user, uint256 amount, bool success);
    event BaseURIUpdated(string newBaseURI);
    event RoyaltyUpdated(address receiver, uint96 feeNumerator);
    event MintingPaused(bool paused);
    event GlobalMaxPerWalletUpdated(uint256 oldMax, uint256 newMax);

    // ============ Custom Errors ============
    error MintingIsPaused();
    error ExceedsGlobalMaxPerWallet(uint256 requested, uint256 remaining);
    error NoActivePhase();
    error PhaseNotActive(uint256 phaseId);
    error PhaseNotStarted(uint256 phaseId, uint256 startTime);
    error PhaseEnded(uint256 phaseId, uint256 endTime);
    error NotOnAllowlist(uint256 phaseId);
    error ExceedsPhaseMaxPerWallet(uint256 phaseId, uint256 requested, uint256 remaining);
    error ExceedsPhaseMaxSupply(uint256 phaseId, uint256 requested, uint256 remaining);
    error InvalidPhaseId(uint256 phaseId);
    error InvalidAmount();
    error ExceedsMaxPerTransaction(uint256 amount, uint256 max);
    error ExceedsMaxSupply(uint256 requested, uint256 available);
    error InsufficientPayment(uint256 required, uint256 provided);
    error PlatformFeeTransferFailed();
    error ExceedsOwnerMintCap(uint256 requested, uint256 remaining);
    error NoBalance();
    error WithdrawFailed();
    error TokenDoesNotExist(uint256 tokenId);
    error EmptyArray();
    error ArrayLengthMismatch();
    error TransfersDisabled();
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
        uint256 _maxSupply,
        address _factory,
        bool _transferable
    ) ERC721(_name, _symbol) Ownable(initialOwner) {
        require(_factory != address(0), "Invalid factory");
        baseURI_ = initialBaseURI;
        _setDefaultRoyalty(_royaltyReceiver, _royaltyFee);
        maxSupply = _maxSupply;
        factory = _factory;
        transferable = _transferable;
    }

    // ============ Transfer Override (Soulbound Logic) ============
    
    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal virtual override returns (address) {
        address from = _ownerOf(tokenId);
        
        // Allow minting and burning, block transfers if soulbound
        if (from != address(0) && to != address(0) && !transferable) {
            revert TransfersDisabled();
        }
        
        return super._update(to, tokenId, auth);
    }

    // ============ Phase Management ============
    
    /// @notice Create a new mint phase
    /// @param _name Phase name (e.g., "OG", "Whitelist", "Public")
    /// @param _price Mint price for this phase (in wei)
    /// @param _maxPerWallet Max mints per wallet (0 = unlimited)
    /// @param _maxSupply Max total mints in this phase (0 = use global max)
    /// @param _startTime Unix timestamp when phase starts (0 = immediate)
    /// @param _endTime Unix timestamp when phase ends (0 = never)
    /// @param _requiresAllowlist Whether allowlist check is required
    /// @return phaseId The ID of the created phase
    function createPhase(
        string memory _name,
        uint256 _price,
        uint256 _maxPerWallet,
        uint256 _maxSupply,
        uint256 _startTime,
        uint256 _endTime,
        bool _requiresAllowlist
    ) external onlyOwner returns (uint256) {
        uint256 phaseId = phases.length;
        
        phases.push(MintPhase({
            name: _name,
            price: _price,
            maxPerWallet: _maxPerWallet,
            maxSupply: _maxSupply,
            startTime: _startTime,
            endTime: _endTime,
            requiresAllowlist: _requiresAllowlist,
            active: false,
            minted: 0
        }));
        
        emit PhaseCreated(phaseId, _name, _price, _requiresAllowlist);
        return phaseId;
    }

    /// @notice Update an existing phase
    function updatePhase(
        uint256 _phaseId,
        string memory _name,
        uint256 _price,
        uint256 _maxPerWallet,
        uint256 _maxSupply,
        uint256 _startTime,
        uint256 _endTime,
        bool _requiresAllowlist
    ) external onlyOwner {
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        
        MintPhase storage phase = phases[_phaseId];
        phase.name = _name;
        phase.price = _price;
        phase.maxPerWallet = _maxPerWallet;
        phase.maxSupply = _maxSupply;
        phase.startTime = _startTime;
        phase.endTime = _endTime;
        phase.requiresAllowlist = _requiresAllowlist;
        
        emit PhaseUpdated(_phaseId, _name, _price, _maxPerWallet);
    }

    /// @notice Toggle phase active status
    function setPhaseActive(uint256 _phaseId, bool _active) external onlyOwner {
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        phases[_phaseId].active = _active;
        emit PhaseStatusChanged(_phaseId, _active);
    }

    /// @notice Activate multiple phases at once
    function setMultiplePhasesActive(uint256[] calldata _phaseIds, bool[] calldata _actives) external onlyOwner {
        if (_phaseIds.length != _actives.length) revert ArrayLengthMismatch();
        
        for (uint256 i = 0; i < _phaseIds.length; i++) {
            if (_phaseIds[i] >= phases.length) revert InvalidPhaseId(_phaseIds[i]);
            phases[_phaseIds[i]].active = _actives[i];
            emit PhaseStatusChanged(_phaseIds[i], _actives[i]);
        }
    }

    // ============ Allowlist Management ============
    
    /// @notice Add/remove single address from phase allowlist
    function updatePhaseAllowlist(uint256 _phaseId, address _account, bool _allowed) external onlyOwner {
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        phaseAllowlist[_phaseId][_account] = _allowed;
        emit AllowlistUpdated(_phaseId, _account, _allowed);
    }

    /// @notice Bulk update allowlist for a phase
    function bulkUpdatePhaseAllowlist(
        uint256 _phaseId, 
        address[] calldata _accounts, 
        bool _allowed
    ) external onlyOwner {
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        if (_accounts.length == 0) revert EmptyArray();
        
        for (uint256 i = 0; i < _accounts.length; i++) {
            phaseAllowlist[_phaseId][_accounts[i]] = _allowed;
        }
        
        emit BulkAllowlistUpdated(_phaseId, _accounts.length);
    }

    /// @notice Batch update with individual statuses per address
    function batchUpdatePhaseAllowlist(
        uint256 _phaseId,
        address[] calldata _accounts,
        bool[] calldata _statuses
    ) external onlyOwner {
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        if (_accounts.length == 0) revert EmptyArray();
        if (_accounts.length != _statuses.length) revert ArrayLengthMismatch();
        
        for (uint256 i = 0; i < _accounts.length; i++) {
            phaseAllowlist[_phaseId][_accounts[i]] = _statuses[i];
        }
        
        emit BulkAllowlistUpdated(_phaseId, _accounts.length);
    }

    /// @notice Copy allowlist from one phase to another
    function copyAllowlist(
        uint256 _fromPhaseId, 
        uint256 _toPhaseId, 
        address[] calldata _accounts
    ) external onlyOwner {
        if (_fromPhaseId >= phases.length) revert InvalidPhaseId(_fromPhaseId);
        if (_toPhaseId >= phases.length) revert InvalidPhaseId(_toPhaseId);
        
        for (uint256 i = 0; i < _accounts.length; i++) {
            phaseAllowlist[_toPhaseId][_accounts[i]] = phaseAllowlist[_fromPhaseId][_accounts[i]];
        }
        
        emit BulkAllowlistUpdated(_toPhaseId, _accounts.length);
    }

    // ============ Minting Functions ============
    
    /// @notice Mint NFTs in a specific phase
    /// @param _phaseId The phase to mint in
    /// @param _amount Number of NFTs to mint
    function mintPhase(uint256 _phaseId, uint256 _amount) external payable nonReentrant {
        // Global checks
        if (mintingPaused) revert MintingIsPaused();
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        if (_amount == 0) revert InvalidAmount();
        if (_amount > MAX_MINT_PER_TX) revert ExceedsMaxPerTransaction(_amount, MAX_MINT_PER_TX);
        
        // Check global per-wallet limit
        if (globalMaxPerWallet > 0) {
            uint256 totalMinted = totalMintedByWallet[msg.sender];
            if (totalMinted + _amount > globalMaxPerWallet) {
                revert ExceedsGlobalMaxPerWallet(_amount, globalMaxPerWallet - totalMinted);
            }
        }
        
        MintPhase storage phase = phases[_phaseId];
        
        // Check phase is active
        if (!phase.active) revert PhaseNotActive(_phaseId);
        
        // Check timing
        if (phase.startTime > 0 && block.timestamp < phase.startTime) {
            revert PhaseNotStarted(_phaseId, phase.startTime);
        }
        if (phase.endTime > 0 && block.timestamp > phase.endTime) {
            revert PhaseEnded(_phaseId, phase.endTime);
        }
        
        // Check allowlist
        if (phase.requiresAllowlist && !phaseAllowlist[_phaseId][msg.sender]) {
            revert NotOnAllowlist(_phaseId);
        }
        
        // Check per-wallet limit
        if (phase.maxPerWallet > 0) {
            uint256 alreadyMinted = phaseMintCount[_phaseId][msg.sender];
            if (alreadyMinted + _amount > phase.maxPerWallet) {
                revert ExceedsPhaseMaxPerWallet(_phaseId, _amount, phase.maxPerWallet - alreadyMinted);
            }
        }
        
        // Check phase supply limit
        if (phase.maxSupply > 0 && phase.minted + _amount > phase.maxSupply) {
            revert ExceedsPhaseMaxSupply(_phaseId, _amount, phase.maxSupply - phase.minted);
        }
        
        // Check global supply
        if (tokenCounter + _amount > maxSupply) {
            revert ExceedsMaxSupply(_amount, maxSupply - tokenCounter);
        }

        // Calculate costs
        uint256 factoryFee = NFTsCollectionFactoryV3(factory).nftFee() * _amount;
        uint256 totalCost = (phase.price * _amount) + factoryFee;
        
        if (msg.value < totalCost) {
            revert InsufficientPayment(totalCost, msg.value);
        }

        // Pay platform fee
        if (factoryFee > 0) {
            (bool feeSent, ) = factory.call{value: factoryFee}(
                abi.encodeWithSignature("collectMintFees(uint256)", _amount)
            );
            if (!feeSent) revert PlatformFeeTransferFailed();
        }

        // Update counters
        phase.minted += _amount;
        phaseMintCount[_phaseId][msg.sender] += _amount;
        totalMintedByWallet[msg.sender] += _amount;  // Track global per-wallet
        
        // Mint NFTs
        uint256 startTokenId = tokenCounter;
        unchecked {
            for (uint256 i = 0; i < _amount; ++i) {
                _safeMint(msg.sender, startTokenId + i);
            }
            tokenCounter = startTokenId + _amount;
        }

        emit BulkMinted(msg.sender, startTokenId, _amount, _phaseId);

        // Refund excess
        if (msg.value > totalCost) {
            uint256 refund = msg.value - totalCost;
            (bool refundSuccess, ) = payable(msg.sender).call{value: refund}("");
            emit RefundProcessed(msg.sender, refund, refundSuccess);
        }
    }

    /// @notice Find the best phase for a user and mint (convenience function)
    /// @dev Automatically finds the cheapest active phase the user qualifies for
    function mint(uint256 _amount) external payable nonReentrant {
        // Global checks first
        if (mintingPaused) revert MintingIsPaused();
        
        // Check global per-wallet limit
        if (globalMaxPerWallet > 0) {
            uint256 totalMinted = totalMintedByWallet[msg.sender];
            if (totalMinted + _amount > globalMaxPerWallet) {
                revert ExceedsGlobalMaxPerWallet(_amount, globalMaxPerWallet - totalMinted);
            }
        }
        
        (uint256 bestPhaseId, bool found) = findBestPhase(msg.sender, _amount);
        if (!found) revert NoActivePhase();
        
        // Delegate to internal mint function
        _mintInPhase(bestPhaseId, _amount);
    }

    /// @notice Internal mint function to avoid reentrancy issues
    function _mintInPhase(uint256 _phaseId, uint256 _amount) internal {
        if (_amount == 0) revert InvalidAmount();
        if (_amount > MAX_MINT_PER_TX) revert ExceedsMaxPerTransaction(_amount, MAX_MINT_PER_TX);
        
        MintPhase storage phase = phases[_phaseId];
        
        // All validations
        if (!phase.active) revert PhaseNotActive(_phaseId);
        if (phase.startTime > 0 && block.timestamp < phase.startTime) {
            revert PhaseNotStarted(_phaseId, phase.startTime);
        }
        if (phase.endTime > 0 && block.timestamp > phase.endTime) {
            revert PhaseEnded(_phaseId, phase.endTime);
        }
        if (phase.requiresAllowlist && !phaseAllowlist[_phaseId][msg.sender]) {
            revert NotOnAllowlist(_phaseId);
        }
        if (phase.maxPerWallet > 0) {
            uint256 alreadyMinted = phaseMintCount[_phaseId][msg.sender];
            if (alreadyMinted + _amount > phase.maxPerWallet) {
                revert ExceedsPhaseMaxPerWallet(_phaseId, _amount, phase.maxPerWallet - alreadyMinted);
            }
        }
        if (phase.maxSupply > 0 && phase.minted + _amount > phase.maxSupply) {
            revert ExceedsPhaseMaxSupply(_phaseId, _amount, phase.maxSupply - phase.minted);
        }
        if (tokenCounter + _amount > maxSupply) {
            revert ExceedsMaxSupply(_amount, maxSupply - tokenCounter);
        }

        uint256 factoryFee = NFTsCollectionFactoryV3(factory).nftFee() * _amount;
        uint256 totalCost = (phase.price * _amount) + factoryFee;
        
        if (msg.value < totalCost) {
            revert InsufficientPayment(totalCost, msg.value);
        }

        if (factoryFee > 0) {
            (bool feeSent, ) = factory.call{value: factoryFee}(
                abi.encodeWithSignature("collectMintFees(uint256)", _amount)
            );
            if (!feeSent) revert PlatformFeeTransferFailed();
        }

        phase.minted += _amount;
        phaseMintCount[_phaseId][msg.sender] += _amount;
        totalMintedByWallet[msg.sender] += _amount;  // Track global per-wallet
        
        uint256 startTokenId = tokenCounter;
        unchecked {
            for (uint256 i = 0; i < _amount; ++i) {
                _safeMint(msg.sender, startTokenId + i);
            }
            tokenCounter = startTokenId + _amount;
        }

        emit BulkMinted(msg.sender, startTokenId, _amount, _phaseId);

        if (msg.value > totalCost) {
            uint256 refund = msg.value - totalCost;
            (bool refundSuccess, ) = payable(msg.sender).call{value: refund}("");
            emit RefundProcessed(msg.sender, refund, refundSuccess);
        }
    }

    /// @notice Owner mint without paying (for airdrops, team allocation)
    function ownerMint(address _to, uint256 _amount) external onlyOwner nonReentrant {
        if (tokenCounter + _amount > maxSupply) {
            revert ExceedsMaxSupply(_amount, maxSupply - tokenCounter);
        }
        
        uint256 remaining = MAX_OWNER_MINT - ownerMintedCount;
        if (_amount > remaining) {
            revert ExceedsOwnerMintCap(_amount, remaining);
        }

        ownerMintedCount += _amount;
        uint256 startTokenId = tokenCounter;
        
        unchecked {
            for (uint256 i = 0; i < _amount; ++i) {
                _safeMint(_to, startTokenId + i);
            }
            tokenCounter = startTokenId + _amount;
        }

        emit BulkMinted(_to, startTokenId, _amount, type(uint256).max); // max = owner mint
    }

    /// @notice Bulk airdrop to multiple addresses
    function bulkAirdrop(
        address[] calldata _recipients, 
        uint256[] calldata _amounts
    ) external onlyOwner nonReentrant {
        if (_recipients.length == 0) revert EmptyArray();
        if (_recipients.length != _amounts.length) revert ArrayLengthMismatch();
        
        uint256 totalAmount = 0;
        for (uint256 i = 0; i < _amounts.length; ++i) {
            totalAmount += _amounts[i];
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
            for (uint256 i = 0; i < _recipients.length; ++i) {
                uint256 recipientStart = currentTokenId;
                for (uint256 j = 0; j < _amounts[i]; ++j) {
                    _safeMint(_recipients[i], currentTokenId);
                    ++currentTokenId;
                }
                emit BulkMinted(_recipients[i], recipientStart, _amounts[i], type(uint256).max);
            }
            tokenCounter = currentTokenId;
        }
    }

    // ============ View Functions ============
    
    /// @notice Find the best (cheapest) active phase for a user
    function findBestPhase(address _user, uint256 _amount) public view returns (uint256 bestPhaseId, bool found) {
        uint256 lowestPrice = type(uint256).max;
        
        for (uint256 i = 0; i < phases.length; i++) {
            MintPhase storage phase = phases[i];
            
            // Skip inactive phases
            if (!phase.active) continue;
            
            // Check timing
            if (phase.startTime > 0 && block.timestamp < phase.startTime) continue;
            if (phase.endTime > 0 && block.timestamp > phase.endTime) continue;
            
            // Check allowlist
            if (phase.requiresAllowlist && !phaseAllowlist[i][_user]) continue;
            
            // Check per-wallet limit
            if (phase.maxPerWallet > 0) {
                uint256 alreadyMinted = phaseMintCount[i][_user];
                if (alreadyMinted + _amount > phase.maxPerWallet) continue;
            }
            
            // Check phase supply
            if (phase.maxSupply > 0 && phase.minted + _amount > phase.maxSupply) continue;
            
            // Track cheapest valid phase
            if (phase.price < lowestPrice) {
                lowestPrice = phase.price;
                bestPhaseId = i;
                found = true;
            }
        }
    }

    /// @notice Get all phases a user can mint in
    function getEligiblePhases(address _user, uint256 _amount) external view returns (
        uint256[] memory phaseIds,
        string[] memory names,
        uint256[] memory prices,
        uint256[] memory remainingPerWallet
    ) {
        // First count eligible phases
        uint256 count = 0;
        for (uint256 i = 0; i < phases.length; i++) {
            if (_isEligibleForPhase(_user, i, _amount)) count++;
        }
        
        // Allocate arrays
        phaseIds = new uint256[](count);
        names = new string[](count);
        prices = new uint256[](count);
        remainingPerWallet = new uint256[](count);
        
        // Fill arrays
        uint256 index = 0;
        for (uint256 i = 0; i < phases.length; i++) {
            if (_isEligibleForPhase(_user, i, _amount)) {
                MintPhase storage phase = phases[i];
                phaseIds[index] = i;
                names[index] = phase.name;
                prices[index] = phase.price;
                
                if (phase.maxPerWallet > 0) {
                    remainingPerWallet[index] = phase.maxPerWallet - phaseMintCount[i][_user];
                } else {
                    remainingPerWallet[index] = type(uint256).max;
                }
                index++;
            }
        }
    }

    function _isEligibleForPhase(address _user, uint256 _phaseId, uint256 _amount) internal view returns (bool) {
        MintPhase storage phase = phases[_phaseId];
        
        if (!phase.active) return false;
        if (phase.startTime > 0 && block.timestamp < phase.startTime) return false;
        if (phase.endTime > 0 && block.timestamp > phase.endTime) return false;
        if (phase.requiresAllowlist && !phaseAllowlist[_phaseId][_user]) return false;
        if (phase.maxPerWallet > 0 && phaseMintCount[_phaseId][_user] + _amount > phase.maxPerWallet) return false;
        if (phase.maxSupply > 0 && phase.minted + _amount > phase.maxSupply) return false;
        
        return true;
    }

    /// @notice Get phase count
    function getPhaseCount() external view returns (uint256) {
        return phases.length;
    }

    /// @notice Get phase details
    function getPhase(uint256 _phaseId) external view returns (MintPhase memory) {
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        return phases[_phaseId];
    }

    /// @notice Get all phases
    function getAllPhases() external view returns (MintPhase[] memory) {
        return phases;
    }

    /// @notice Check if address is on allowlist for a phase
    function isOnAllowlist(uint256 _phaseId, address _account) external view returns (bool) {
        if (_phaseId >= phases.length) return false;
        return phaseAllowlist[_phaseId][_account];
    }

    /// @notice Get user's mint count in a phase
    function getUserPhaseMintCount(uint256 _phaseId, address _user) external view returns (uint256) {
        return phaseMintCount[_phaseId][_user];
    }

    /// @notice Get user's total mint count across all phases
    function getUserTotalMintCount(address _user) external view returns (uint256) {
        return totalMintedByWallet[_user];
    }

    /// @notice Get user's remaining global mint allowance
    function getUserRemainingMints(address _user) external view returns (uint256) {
        if (globalMaxPerWallet == 0) return type(uint256).max; // Unlimited
        uint256 minted = totalMintedByWallet[_user];
        if (minted >= globalMaxPerWallet) return 0;
        return globalMaxPerWallet - minted;
    }

    /// @notice Get comprehensive minting status for a user
    function getUserMintStatus(address _user) external view returns (
        uint256 totalMinted,
        uint256 globalRemaining,
        bool canMint
    ) {
        totalMinted = totalMintedByWallet[_user];
        
        if (globalMaxPerWallet == 0) {
            globalRemaining = type(uint256).max;
        } else if (totalMinted >= globalMaxPerWallet) {
            globalRemaining = 0;
        } else {
            globalRemaining = globalMaxPerWallet - totalMinted;
        }
        
        // Can mint if not paused, has remaining allowance, and collection not sold out
        canMint = !mintingPaused && 
                  globalRemaining > 0 && 
                  tokenCounter < maxSupply;
    }

    // ============ Burn Functions ============
    
    function burn(uint256 _tokenId) external {
        if (_ownerOf(_tokenId) != msg.sender && msg.sender != owner()) {
            revert NotTokenOwner();
        }
        if (_burned[_tokenId]) revert TokenAlreadyBurned(_tokenId);
        
        _burned[_tokenId] = true;
        _burn(_tokenId);
        emit NFTBurned(msg.sender, _tokenId);
    }

    function bulkBurn(uint256[] calldata _tokenIds) external {
        if (_tokenIds.length == 0) revert EmptyArray();
        
        for (uint256 i = 0; i < _tokenIds.length; ++i) {
            uint256 tokenId = _tokenIds[i];
            if (_ownerOf(tokenId) != msg.sender && msg.sender != owner()) {
                revert NotTokenOwner();
            }
            if (_burned[tokenId]) revert TokenAlreadyBurned(tokenId);
            
            _burned[tokenId] = true;
            _burn(tokenId);
        }
        
        emit BulkBurned(msg.sender, _tokenIds);
    }

    // ============ Admin Functions ============
    
    /// @notice Pause/unpause all minting (emergency)
    function setMintingPaused(bool _paused) external onlyOwner {
        mintingPaused = _paused;
        emit MintingPaused(_paused);
    }

    /// @notice Set global max per wallet (across all phases)
    /// @param _max Maximum mints per wallet (0 = unlimited)
    function setGlobalMaxPerWallet(uint256 _max) external onlyOwner {
        uint256 oldMax = globalMaxPerWallet;
        globalMaxPerWallet = _max;
        emit GlobalMaxPerWalletUpdated(oldMax, _max);
    }

    function withdraw() external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        if (balance == 0) revert NoBalance();
        
        (bool success, ) = payable(owner()).call{value: balance}("");
        if (!success) revert WithdrawFailed();
        
        emit Withdrawn(owner(), balance);
    }

    function setBaseURI(string memory _newURI) external onlyOwner {
        baseURI_ = _newURI;
        emit BaseURIUpdated(_newURI);
    }

    function setRoyaltyInfo(address _receiver, uint96 _feeNumerator) external onlyOwner {
        _setDefaultRoyalty(_receiver, _feeNumerator);
        emit RoyaltyUpdated(_receiver, _feeNumerator);
    }

    // ============ Metadata ============
    
    function _baseURI() internal view override returns (string memory) {
        return baseURI_;
    }

    function tokenURI(uint256 _tokenId) public view override returns (string memory) {
        if (_ownerOf(_tokenId) == address(0) && !_burned[_tokenId]) {
            revert TokenDoesNotExist(_tokenId);
        }
        
        string memory base = _baseURI();
        return bytes(base).length > 0 
            ? string(abi.encodePacked(base, _tokenId.toString(), ".json"))
            : "";
    }

    function supportsInterface(bytes4 interfaceId) 
        public 
        view 
        override(ERC721, ERC2981) 
        returns (bool) 
    {
        return super.supportsInterface(interfaceId);
    }
}
