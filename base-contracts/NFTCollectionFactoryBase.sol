// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

/**
 * @title NFT Collection Factory for Base Chain
 * @notice Port of NFTsCollectionFactoryV3 for Base — platform fees paid in ERC20 $G token.
 * @dev Key differences from Gravity version:
 *      - All platform fees (deployment, collection, per-mint) collected in ERC20 $G via transferFrom
 *      - Creator mint revenue stays in native ETH
 *      - Users must approve this factory for $G before deploying or minting
 *
 * $G on Base: 0x9C7BEBa8F6eF6643aBd725e45a4E8387eF260649
 * @custom:security-contact security@lumio.markets
 */

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/common/ERC2981.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

/// @title NFT Collection Factory (Base)
/// @notice Deploys NFT collections with multi-phase minting; platform fees in ERC20 $G
contract NFTCollectionFactoryBase is Ownable, ReentrancyGuard {
    using Strings for uint256;
    using SafeERC20 for IERC20;

    // ============ State Variables ============
    address[] public deployedCollections;
    address public treasury;

    /// @notice ERC20 token used for platform fees (bridged $G on Base)
    IERC20 public feeToken;

    // Platform fees denominated in feeToken units (18 decimals for $G)
    uint256 public deploymentFee = 50 ether;   // 50 $G
    uint256 public collectionFee = 500 ether;  // 500 $G
    uint256 public nftFee = 50 ether;          // 50 $G per mint

    // ============ Events ============
    event CollectionDeployed(
        address indexed collection,
        address indexed deployer,
        string name,
        string symbol,
        bool transferable
    );
    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event TreasuryWithdrawn(address indexed treasury, address indexed token, uint256 amount);
    event FeesUpdated(uint256 deployFee, uint256 collFee, uint256 nftFee);
    event FeeTokenUpdated(address indexed oldToken, address indexed newToken);

    // ============ Custom Errors ============
    error InvalidTreasuryAddress();
    error InvalidFeeToken();
    error InsufficientAllowance(uint256 required, uint256 provided);
    error RoyaltyTooHigh(uint96 royalty);
    error NoFundsAvailable();
    error WithdrawFailed();
    error NotAuthorized();
    error InvalidMintFee(uint256 expected, uint256 provided);

    // ============ Constructor ============
    /// @param _initialTreasury Treasury address for fee collection
    /// @param _feeToken ERC20 $G token address on Base
    constructor(address _initialTreasury, address _feeToken) Ownable(msg.sender) {
        if (_initialTreasury == address(0)) revert InvalidTreasuryAddress();
        if (_feeToken == address(0)) revert InvalidFeeToken();
        treasury = _initialTreasury;
        feeToken = IERC20(_feeToken);
        emit TreasuryUpdated(address(0), _initialTreasury);
        emit FeeTokenUpdated(address(0), _feeToken);
    }

    // ============ Admin Functions ============

    function setFees(uint256 _deployFee, uint256 _collFee, uint256 _nftFee) external onlyOwner {
        deploymentFee = _deployFee;
        collectionFee = _collFee;
        nftFee = _nftFee;
        emit FeesUpdated(_deployFee, _collFee, _nftFee);
    }

    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert InvalidTreasuryAddress();
        address oldTreasury = treasury;
        treasury = _treasury;
        emit TreasuryUpdated(oldTreasury, _treasury);
    }

    /// @notice Update fee token (e.g., migrate to new $G bridge)
    function setFeeToken(address _feeToken) external onlyOwner {
        if (_feeToken == address(0)) revert InvalidFeeToken();
        address oldToken = address(feeToken);
        feeToken = IERC20(_feeToken);
        emit FeeTokenUpdated(oldToken, _feeToken);
    }

    /// @notice Withdraw collected $G fees to treasury
    function withdrawTreasury() external nonReentrant {
        if (msg.sender != owner() && msg.sender != treasury) {
            revert NotAuthorized();
        }

        uint256 balance = feeToken.balanceOf(address(this));
        if (balance == 0) revert NoFundsAvailable();

        feeToken.safeTransfer(treasury, balance);
        emit TreasuryWithdrawn(treasury, address(feeToken), balance);
    }

    /// @notice Withdraw any accidentally sent native ETH
    function withdrawNative() external onlyOwner {
        uint256 balance = address(this).balance;
        if (balance == 0) revert NoFundsAvailable();
        (bool success, ) = payable(treasury).call{value: balance}("");
        if (!success) revert WithdrawFailed();
    }

    // ============ Collection Deployment ============

    /// @notice Deploy a new NFT collection. Platform fee paid in ERC20 $G (requires prior approval).
    /// @dev User must call feeToken.approve(factory, deploymentFee + collectionFee) before calling this.
    function createCollection(
        string memory _name,
        string memory _symbol,
        string memory _baseURI,
        uint96 _royaltyFee,
        address _royaltyReceiver,
        uint256 _maxSupply,
        bool _transferable
    ) external nonReentrant {
        uint256 requiredFee = deploymentFee + collectionFee;

        if (_royaltyFee > 10000) {
            revert RoyaltyTooHigh(_royaltyFee);
        }

        // Pull $G fee from deployer → this contract
        feeToken.safeTransferFrom(msg.sender, address(this), requiredFee);

        // Deploy new NFT collection with multi-phase support
        NFTCollectionBase newCollection = new NFTCollectionBase(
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
    }

    /// @notice Collect per-mint platform fees in ERC20 $G.
    /// @dev Called by NFTCollectionBase during mintPhase. Minter must have approved factory for nftFee * amount.
    /// @param _amount Number of NFTs being minted
    /// @param _payer Address paying the fee (the minter)
    function collectMintFees(uint256 _amount, address _payer) external nonReentrant {
        uint256 expectedFee = nftFee * _amount;
        // Pull from minter directly to this contract
        feeToken.safeTransferFrom(_payer, address(this), expectedFee);
    }

    // ============ View Functions ============

    function getDeployedCollections() external view returns (address[] memory) {
        return deployedCollections;
    }

    function getDeployedCollectionsCount() external view returns (uint256) {
        return deployedCollections.length;
    }

    receive() external payable {}
}

// ===============================================================
// ============ NFT Collection Contract (Base) ===================
// ===============================================================

/// @title NFT Collection (Base)
/// @notice Multi-phase minting NFT collection for Base chain.
///         Mint price paid in native ETH; platform fee paid in ERC20 $G.
contract NFTCollectionBase is ERC721, ERC2981, Ownable, ReentrancyGuard {
    using Strings for uint256;
    using SafeERC20 for IERC20;

    // ============ Phase Configuration ============
    struct MintPhase {
        string name;
        uint256 price;          // In native ETH (wei)
        uint256 maxPerWallet;
        uint256 maxSupply;
        uint256 startTime;
        uint256 endTime;
        bool requiresAllowlist;
        bool active;
        uint256 minted;
    }

    // ============ State Variables ============
    string private baseURI_;
    uint256 public tokenCounter;
    uint256 public immutable maxSupply;
    bool public immutable transferable;
    address public immutable factory;

    uint256 public constant MAX_OWNER_MINT = 100;
    uint256 public constant MAX_MINT_PER_TX = 20;
    uint256 public ownerMintedCount;

    // Global minting controls
    bool public mintingPaused;
    uint256 public globalMaxPerWallet;
    mapping(address => uint256) public totalMintedByWallet;

    // Phase management
    MintPhase[] public phases;
    mapping(uint256 => mapping(address => bool)) public phaseAllowlist;
    mapping(uint256 => mapping(address => uint256)) public phaseMintCount;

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
        if (from != address(0) && to != address(0) && !transferable) {
            revert TransfersDisabled();
        }
        return super._update(to, tokenId, auth);
    }

    // ============ Phase Management ============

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

    function setPhaseActive(uint256 _phaseId, bool _active) external onlyOwner {
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        phases[_phaseId].active = _active;
        emit PhaseStatusChanged(_phaseId, _active);
    }

    function setMultiplePhasesActive(uint256[] calldata _phaseIds, bool[] calldata _actives) external onlyOwner {
        if (_phaseIds.length != _actives.length) revert ArrayLengthMismatch();
        for (uint256 i = 0; i < _phaseIds.length; i++) {
            if (_phaseIds[i] >= phases.length) revert InvalidPhaseId(_phaseIds[i]);
            phases[_phaseIds[i]].active = _actives[i];
            emit PhaseStatusChanged(_phaseIds[i], _actives[i]);
        }
    }

    // ============ Allowlist Management ============

    function updatePhaseAllowlist(uint256 _phaseId, address _account, bool _allowed) external onlyOwner {
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        phaseAllowlist[_phaseId][_account] = _allowed;
        emit AllowlistUpdated(_phaseId, _account, _allowed);
    }

    function bulkUpdatePhaseAllowlist(uint256 _phaseId, address[] calldata _accounts, bool _allowed) external onlyOwner {
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        if (_accounts.length == 0) revert EmptyArray();
        for (uint256 i = 0; i < _accounts.length; i++) {
            phaseAllowlist[_phaseId][_accounts[i]] = _allowed;
        }
        emit BulkAllowlistUpdated(_phaseId, _accounts.length);
    }

    function batchUpdatePhaseAllowlist(uint256 _phaseId, address[] calldata _accounts, bool[] calldata _statuses) external onlyOwner {
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        if (_accounts.length == 0) revert EmptyArray();
        if (_accounts.length != _statuses.length) revert ArrayLengthMismatch();
        for (uint256 i = 0; i < _accounts.length; i++) {
            phaseAllowlist[_phaseId][_accounts[i]] = _statuses[i];
        }
        emit BulkAllowlistUpdated(_phaseId, _accounts.length);
    }

    function copyAllowlist(uint256 _fromPhaseId, uint256 _toPhaseId, address[] calldata _accounts) external onlyOwner {
        if (_fromPhaseId >= phases.length) revert InvalidPhaseId(_fromPhaseId);
        if (_toPhaseId >= phases.length) revert InvalidPhaseId(_toPhaseId);
        for (uint256 i = 0; i < _accounts.length; i++) {
            phaseAllowlist[_toPhaseId][_accounts[i]] = phaseAllowlist[_fromPhaseId][_accounts[i]];
        }
        emit BulkAllowlistUpdated(_toPhaseId, _accounts.length);
    }

    // ============ Minting Functions ============

    /// @notice Mint NFTs in a specific phase.
    ///         msg.value = phase.price * amount (native ETH for creator)
    ///         Minter must have approved factory's feeToken for nftFee * amount (ERC20 $G for platform)
    function mintPhase(uint256 _phaseId, uint256 _amount) external payable nonReentrant {
        if (mintingPaused) revert MintingIsPaused();
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        if (_amount == 0) revert InvalidAmount();
        if (_amount > MAX_MINT_PER_TX) revert ExceedsMaxPerTransaction(_amount, MAX_MINT_PER_TX);

        // Global per-wallet limit
        if (globalMaxPerWallet > 0) {
            uint256 totalMinted = totalMintedByWallet[msg.sender];
            if (totalMinted + _amount > globalMaxPerWallet) {
                revert ExceedsGlobalMaxPerWallet(_amount, globalMaxPerWallet - totalMinted);
            }
        }

        MintPhase storage phase = phases[_phaseId];

        if (!phase.active) revert PhaseNotActive(_phaseId);
        if (phase.startTime > 0 && block.timestamp < phase.startTime) revert PhaseNotStarted(_phaseId, phase.startTime);
        if (phase.endTime > 0 && block.timestamp > phase.endTime) revert PhaseEnded(_phaseId, phase.endTime);
        if (phase.requiresAllowlist && !phaseAllowlist[_phaseId][msg.sender]) revert NotOnAllowlist(_phaseId);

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

        // Creator revenue: native ETH
        uint256 creatorCost = phase.price * _amount;
        if (msg.value < creatorCost) {
            revert InsufficientPayment(creatorCost, msg.value);
        }

        // Platform fee: ERC20 $G pulled from minter via factory
        uint256 factoryNftFee = NFTCollectionFactoryBase(factory).nftFee();
        if (factoryNftFee > 0) {
            // Factory pulls $G from msg.sender (minter must have approved factory)
            NFTCollectionFactoryBase(factory).collectMintFees(_amount, msg.sender);
        }

        // Update counters
        phase.minted += _amount;
        phaseMintCount[_phaseId][msg.sender] += _amount;
        totalMintedByWallet[msg.sender] += _amount;

        // Mint NFTs
        uint256 startTokenId = tokenCounter;
        unchecked {
            for (uint256 i = 0; i < _amount; ++i) {
                _safeMint(msg.sender, startTokenId + i);
            }
            tokenCounter = startTokenId + _amount;
        }

        emit BulkMinted(msg.sender, startTokenId, _amount, _phaseId);

        // Refund excess native ETH
        if (msg.value > creatorCost) {
            uint256 refund = msg.value - creatorCost;
            (bool refundSuccess, ) = payable(msg.sender).call{value: refund}("");
            // Silently handle refund failure (CEI preserved)
        }
    }

    /// @notice Auto-find best phase and mint
    function mint(uint256 _amount) external payable nonReentrant {
        if (mintingPaused) revert MintingIsPaused();
        if (globalMaxPerWallet > 0) {
            uint256 totalMinted = totalMintedByWallet[msg.sender];
            if (totalMinted + _amount > globalMaxPerWallet) {
                revert ExceedsGlobalMaxPerWallet(_amount, globalMaxPerWallet - totalMinted);
            }
        }

        (uint256 bestPhaseId, bool found) = findBestPhase(msg.sender, _amount);
        if (!found) revert NoActivePhase();

        _mintInPhase(bestPhaseId, _amount);
    }

    function _mintInPhase(uint256 _phaseId, uint256 _amount) internal {
        if (_amount == 0) revert InvalidAmount();
        if (_amount > MAX_MINT_PER_TX) revert ExceedsMaxPerTransaction(_amount, MAX_MINT_PER_TX);

        MintPhase storage phase = phases[_phaseId];

        if (!phase.active) revert PhaseNotActive(_phaseId);
        if (phase.startTime > 0 && block.timestamp < phase.startTime) revert PhaseNotStarted(_phaseId, phase.startTime);
        if (phase.endTime > 0 && block.timestamp > phase.endTime) revert PhaseEnded(_phaseId, phase.endTime);
        if (phase.requiresAllowlist && !phaseAllowlist[_phaseId][msg.sender]) revert NotOnAllowlist(_phaseId);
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

        uint256 creatorCost = phase.price * _amount;
        if (msg.value < creatorCost) {
            revert InsufficientPayment(creatorCost, msg.value);
        }

        uint256 factoryNftFee = NFTCollectionFactoryBase(factory).nftFee();
        if (factoryNftFee > 0) {
            NFTCollectionFactoryBase(factory).collectMintFees(_amount, msg.sender);
        }

        phase.minted += _amount;
        phaseMintCount[_phaseId][msg.sender] += _amount;
        totalMintedByWallet[msg.sender] += _amount;

        uint256 startTokenId = tokenCounter;
        unchecked {
            for (uint256 i = 0; i < _amount; ++i) {
                _safeMint(msg.sender, startTokenId + i);
            }
            tokenCounter = startTokenId + _amount;
        }

        emit BulkMinted(msg.sender, startTokenId, _amount, _phaseId);

        if (msg.value > creatorCost) {
            uint256 refund = msg.value - creatorCost;
            (bool refundSuccess, ) = payable(msg.sender).call{value: refund}("");
        }
    }

    function ownerMint(address _to, uint256 _amount) external onlyOwner nonReentrant {
        if (tokenCounter + _amount > maxSupply) revert ExceedsMaxSupply(_amount, maxSupply - tokenCounter);
        uint256 remaining = MAX_OWNER_MINT - ownerMintedCount;
        if (_amount > remaining) revert ExceedsOwnerMintCap(_amount, remaining);

        ownerMintedCount += _amount;
        uint256 startTokenId = tokenCounter;
        unchecked {
            for (uint256 i = 0; i < _amount; ++i) {
                _safeMint(_to, startTokenId + i);
            }
            tokenCounter = startTokenId + _amount;
        }
        emit BulkMinted(_to, startTokenId, _amount, type(uint256).max);
    }

    function bulkAirdrop(address[] calldata _recipients, uint256[] calldata _amounts) external onlyOwner nonReentrant {
        if (_recipients.length == 0) revert EmptyArray();
        if (_recipients.length != _amounts.length) revert ArrayLengthMismatch();

        uint256 totalAmount = 0;
        for (uint256 i = 0; i < _amounts.length; ++i) {
            totalAmount += _amounts[i];
        }
        if (tokenCounter + totalAmount > maxSupply) revert ExceedsMaxSupply(totalAmount, maxSupply - tokenCounter);
        uint256 remaining = MAX_OWNER_MINT - ownerMintedCount;
        if (totalAmount > remaining) revert ExceedsOwnerMintCap(totalAmount, remaining);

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

    function findBestPhase(address _user, uint256 _amount) public view returns (uint256 bestPhaseId, bool found) {
        uint256 lowestPrice = type(uint256).max;
        for (uint256 i = 0; i < phases.length; i++) {
            MintPhase storage phase = phases[i];
            if (!phase.active) continue;
            if (phase.startTime > 0 && block.timestamp < phase.startTime) continue;
            if (phase.endTime > 0 && block.timestamp > phase.endTime) continue;
            if (phase.requiresAllowlist && !phaseAllowlist[i][_user]) continue;
            if (phase.maxPerWallet > 0 && phaseMintCount[i][_user] + _amount > phase.maxPerWallet) continue;
            if (phase.maxSupply > 0 && phase.minted + _amount > phase.maxSupply) continue;
            if (phase.price < lowestPrice) {
                lowestPrice = phase.price;
                bestPhaseId = i;
                found = true;
            }
        }
    }

    function getEligiblePhases(address _user, uint256 _amount) external view returns (
        uint256[] memory phaseIds,
        string[] memory names,
        uint256[] memory prices,
        uint256[] memory remainingPerWallet
    ) {
        uint256 count = 0;
        for (uint256 i = 0; i < phases.length; i++) {
            if (_isEligibleForPhase(_user, i, _amount)) count++;
        }
        phaseIds = new uint256[](count);
        names = new string[](count);
        prices = new uint256[](count);
        remainingPerWallet = new uint256[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < phases.length; i++) {
            if (_isEligibleForPhase(_user, i, _amount)) {
                MintPhase storage phase = phases[i];
                phaseIds[index] = i;
                names[index] = phase.name;
                prices[index] = phase.price;
                remainingPerWallet[index] = phase.maxPerWallet > 0 ? phase.maxPerWallet - phaseMintCount[i][_user] : type(uint256).max;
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

    function getPhaseCount() external view returns (uint256) { return phases.length; }
    function getPhase(uint256 _phaseId) external view returns (MintPhase memory) {
        if (_phaseId >= phases.length) revert InvalidPhaseId(_phaseId);
        return phases[_phaseId];
    }
    function getAllPhases() external view returns (MintPhase[] memory) { return phases; }
    function isOnAllowlist(uint256 _phaseId, address _account) external view returns (bool) {
        if (_phaseId >= phases.length) return false;
        return phaseAllowlist[_phaseId][_account];
    }
    function getUserPhaseMintCount(uint256 _phaseId, address _user) external view returns (uint256) { return phaseMintCount[_phaseId][_user]; }
    function getUserTotalMintCount(address _user) external view returns (uint256) { return totalMintedByWallet[_user]; }
    function getUserRemainingMints(address _user) external view returns (uint256) {
        if (globalMaxPerWallet == 0) return type(uint256).max;
        uint256 minted = totalMintedByWallet[_user];
        return minted >= globalMaxPerWallet ? 0 : globalMaxPerWallet - minted;
    }
    function getUserMintStatus(address _user) external view returns (uint256 totalMinted, uint256 globalRemaining, bool canMint) {
        totalMinted = totalMintedByWallet[_user];
        globalRemaining = globalMaxPerWallet == 0 ? type(uint256).max : (totalMinted >= globalMaxPerWallet ? 0 : globalMaxPerWallet - totalMinted);
        canMint = !mintingPaused && globalRemaining > 0 && tokenCounter < maxSupply;
    }

    // ============ Burn Functions ============

    function burn(uint256 _tokenId) external {
        if (_ownerOf(_tokenId) != msg.sender && msg.sender != owner()) revert NotTokenOwner();
        if (_burned[_tokenId]) revert TokenAlreadyBurned(_tokenId);
        _burned[_tokenId] = true;
        _burn(_tokenId);
        emit NFTBurned(msg.sender, _tokenId);
    }

    function bulkBurn(uint256[] calldata _tokenIds) external {
        if (_tokenIds.length == 0) revert EmptyArray();
        for (uint256 i = 0; i < _tokenIds.length; ++i) {
            uint256 tokenId = _tokenIds[i];
            if (_ownerOf(tokenId) != msg.sender && msg.sender != owner()) revert NotTokenOwner();
            if (_burned[tokenId]) revert TokenAlreadyBurned(tokenId);
            _burned[tokenId] = true;
            _burn(tokenId);
        }
        emit BulkBurned(msg.sender, _tokenIds);
    }

    // ============ Admin Functions ============

    function setMintingPaused(bool _paused) external onlyOwner {
        mintingPaused = _paused;
        emit MintingPaused(_paused);
    }

    function setGlobalMaxPerWallet(uint256 _max) external onlyOwner {
        uint256 oldMax = globalMaxPerWallet;
        globalMaxPerWallet = _max;
        emit GlobalMaxPerWalletUpdated(oldMax, _max);
    }

    /// @notice Withdraw creator's native ETH revenue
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

    function _baseURI() internal view override returns (string memory) { return baseURI_; }

    function tokenURI(uint256 _tokenId) public view override returns (string memory) {
        if (_ownerOf(_tokenId) == address(0) && !_burned[_tokenId]) revert TokenDoesNotExist(_tokenId);
        string memory base = _baseURI();
        return bytes(base).length > 0 ? string(abi.encodePacked(base, _tokenId.toString(), ".json")) : "";
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC721, ERC2981) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
