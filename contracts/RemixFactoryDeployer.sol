// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/access/Ownable2Step.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Royalty.sol";
import "@openzeppelin/contracts/utils/Counters.sol";
import "@openzeppelin/contracts/utils/Address.sol";
import "@openzeppelin/contracts/proxy/utils/Initializable.sol";

/**
 * @title NFT
 * @dev NFT contract with built-in royalties, minting controls, and batch operations
 */
contract NFT is ERC721, ERC721URIStorage, ERC721Royalty, Ownable {
    using Counters for Counters.Counter;
    
    Counters.Counter private _tokenIdCounter;
    
    // Contract configuration
    uint256 public immutable maxSupply;
    uint256 public mintPrice;
    bool public mintEnabled = true;
    
    // Stats
    uint256 public totalMinted;
    
    // Events
    event NFTMinted(address indexed to, uint256 indexed tokenId, string tokenURI);
    event BatchMinted(address indexed to, uint256 startTokenId, uint256 amount);
    event MintStateChanged(bool enabled);
    event MintPriceUpdated(uint256 newPrice);
    
    constructor(
        string memory name,
        string memory symbol,
        uint256 _maxSupply,
        uint256 _mintPrice,
        address _royaltyRecipient,
        uint96 _royaltyFee
    ) ERC721(name, symbol) {
        require(_maxSupply > 0, "Max supply must be greater than 0");
        require(_maxSupply <= 1000000, "Max supply cannot exceed 1,000,000");
        require(_royaltyFee <= 1000, "Royalty fee cannot exceed 10%");
        require(_royaltyRecipient != address(0), "Invalid royalty recipient");
        
        maxSupply = _maxSupply;
        mintPrice = _mintPrice;
        
        // Set default royalty
        _setDefaultRoyalty(_royaltyRecipient, _royaltyFee);
        
        // Start token IDs at 1
        _tokenIdCounter.increment();
    }
    
    /**
     * @dev Mint a single NFT
     */
    function mint(address to, string memory _tokenURI) external payable {
        require(mintEnabled, "Minting is disabled");
        require(msg.value >= mintPrice, "Insufficient payment");
        require(totalMinted < maxSupply, "Max supply reached");
        require(to != address(0), "Cannot mint to zero address");
        
        uint256 tokenId = _tokenIdCounter.current();
        _tokenIdCounter.increment();
        totalMinted++;
        
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, _tokenURI);
        
        emit NFTMinted(to, tokenId, _tokenURI);
        
        // Refund excess payment
        if (msg.value > mintPrice) {
            payable(msg.sender).transfer(msg.value - mintPrice);
        }
    }
    
    /**
     * @dev Batch mint multiple NFTs
     */
    function batchMint(address to, uint256 amount, string memory baseURI) external payable {
        require(mintEnabled, "Minting is disabled");
        require(amount > 0 && amount <= 100, "Invalid amount (1-100)");
        require(msg.value >= mintPrice * amount, "Insufficient payment");
        require(totalMinted + amount <= maxSupply, "Exceeds max supply");
        require(to != address(0), "Cannot mint to zero address");
        
        uint256 startTokenId = _tokenIdCounter.current();
        
        for (uint256 i = 0; i < amount; i++) {
            uint256 tokenId = _tokenIdCounter.current();
            _tokenIdCounter.increment();
            totalMinted++;
            
            _safeMint(to, tokenId);
            
            // Set URI with token ID appended
            string memory tokenURI = string(abi.encodePacked(baseURI, "/", _toString(tokenId)));
            _setTokenURI(tokenId, tokenURI);
        }
        
        emit BatchMinted(to, startTokenId, amount);
        
        // Refund excess payment
        uint256 totalCost = mintPrice * amount;
        if (msg.value > totalCost) {
            payable(msg.sender).transfer(msg.value - totalCost);
        }
    }
    
    /**
     * @dev Owner can mint for free (for giveaways, etc.)
     */
    function ownerMint(address to, string memory _tokenURI) external onlyOwner {
        require(totalMinted < maxSupply, "Max supply reached");
        require(to != address(0), "Cannot mint to zero address");
        
        uint256 tokenId = _tokenIdCounter.current();
        _tokenIdCounter.increment();
        totalMinted++;
        
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, _tokenURI);
        
        emit NFTMinted(to, tokenId, _tokenURI);
    }
    
    /**
     * @dev Toggle minting on/off
     */
    function setMintEnabled(bool enabled) external onlyOwner {
        mintEnabled = enabled;
        emit MintStateChanged(enabled);
    }
    
    /**
     * @dev Update mint price
     */
    function setMintPrice(uint256 newPrice) external onlyOwner {
        mintPrice = newPrice;
        emit MintPriceUpdated(newPrice);
    }
    
    /**
     * @dev Withdraw contract balance to owner
     */
    function withdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        
        payable(owner()).transfer(balance);
    }
    
    /**
     * @dev Emergency withdrawal (if withdraw fails)
     */
    function emergencyWithdraw() external onlyOwner {
        (bool success, ) = payable(owner()).call{value: address(this).balance}("");
        require(success, "Emergency withdrawal failed");
    }
    
    /**
     * @dev Get contract stats
     */
    function getContractStats() external view returns (
        uint256 _totalMinted,
        uint256 _maxSupply,
        uint256 _mintPrice,
        bool _mintEnabled,
        uint256 _remainingSupply
    ) {
        return (
            totalMinted,
            maxSupply,
            mintPrice,
            mintEnabled,
            maxSupply - totalMinted
        );
    }
    
    // Helper function to convert uint to string
    function _toString(uint256 value) internal pure returns (string memory) {
        if (value == 0) return "0";
        
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits -= 1;
            buffer[digits] = bytes1(uint8(48 + uint256(value % 10)));
            value /= 10;
        }
        return string(buffer);
    }
    
    // Required overrides
    function _burn(uint256 tokenId) internal override(ERC721, ERC721URIStorage, ERC721Royalty) {
        super._burn(tokenId);
    }
    
    function tokenURI(uint256 tokenId) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }
    
    function supportsInterface(bytes4 interfaceId) public view override(ERC721, ERC721Royalty) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}

/**
 * @title NFTFactory 
 * @dev Advanced factory contract for deploying standardized NFT contracts
 */
contract NFTFactory is
    Ownable2Step,
    ReentrancyGuard,
    Pausable,
    AccessControl
{
    using Counters for Counters.Counter;
    using Address for address payable;

    // Treasury (fixed)
    address public treasury;

    // Deployment config
    uint256 public deploymentFee = 1000 ether; // 1000 G tokens
    uint256 public maxDeployments = 10000;
    Counters.Counter private _deploymentCounter;

    // Royalty info (EIP-2981)
    address public royaltyRecipient;
    uint96 public royaltyFee; // in basis points (10000 = 100%)

    // Whitelist
    mapping(address => bool) private _whitelisted;
    bool public whitelistEnabled = false;

    // Time-based controls
    uint256 public deploymentStartTime = block.timestamp;
    uint256 public deploymentEndTime = type(uint256).max;

    // Roles
    bytes32 public constant DEPLOYER_ROLE = keccak256("DEPLOYER_ROLE");
    bytes32 public constant MANAGER_ROLE = keccak256("MANAGER_ROLE");

    // Contract tracking
    mapping(address => address[]) public userContracts;
    mapping(address => ContractInfo) public contractInfo;
    address[] public allContracts;
    
    // Stats
    uint256 public totalContracts;
    uint256 public totalFeesCollected;
    
    struct ContractInfo {
        address contractAddress;
        address deployer;
        string name;
        string symbol;
        uint256 maxSupply;
        uint256 mintPrice;
        uint256 deployedAt;
        bool isVerified;
    }
    
    struct FactoryStats {
        uint256 totalContracts;
        uint256 currentDeploymentFee;
        address treasuryAddress;
        bool isPaused;
        uint256 totalFeesCollected;
    }
    
    // Events
    event NFTDeployed(
        address indexed deployer,
        address indexed nftAddress,
        uint256 deploymentId,
        string name,
        string symbol
    );
    event FundsWithdrawn(uint256 amount);
    event WhitelistUpdated(address indexed account, bool isWhitelisted);
    event DeploymentParametersUpdated(
        uint256 newFee,
        uint256 newMaxDeployments,
        uint256 startTime,
        uint256 endTime
    );
    event ContractDeployed(
        address indexed contractAddress,
        address indexed deployer,
        string name,
        string symbol,
        uint256 maxSupply,
        uint256 mintPrice
    );
    event DeploymentFeeUpdated(uint256 oldFee, uint256 newFee);
    event TreasuryUpdated(address oldTreasury, address newTreasury);
    event ContractVerified(address indexed contractAddress);
    
    constructor(address _treasury) {
        require(_treasury != address(0), "Invalid treasury address");
        treasury = _treasury;
        
        // Transfer ownership to deployer
        _transferOwnership(msg.sender);
        
        // Access control setup
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(MANAGER_ROLE, msg.sender);
    }
    
    // ---------------------------
    // DEPLOYMENT LOGIC
    // ---------------------------
    modifier onlyDuringDeploymentWindow() {
        require(
            block.timestamp >= deploymentStartTime &&
                block.timestamp <= deploymentEndTime,
            "Not within deployment window"
        );
        _;
    }

    modifier whitelistOrPublic() {
        require(
            !whitelistEnabled || _whitelisted[msg.sender],
            "Not whitelisted"
        );
        _;
    }

    /**
     * @dev Deploy a new NFT contract
     */
    function deployNFTContract(
        string memory name,
        string memory symbol,
        uint256 maxSupply,
        uint256 mintPrice,
        address royaltyRecipient,
        uint96 royaltyFee
    ) external payable nonReentrant whenNotPaused whitelistOrPublic onlyDuringDeploymentWindow {
        require(msg.value >= deploymentFee, "Insufficient deployment fee");
        require(
            _deploymentCounter.current() < maxDeployments,
            "Max deployments reached"
        );
        require(bytes(name).length > 0 && bytes(name).length <= 50, "Invalid name length");
        require(bytes(symbol).length > 0 && bytes(symbol).length <= 10, "Invalid symbol length");
        require(maxSupply > 0 && maxSupply <= 1000000, "Invalid max supply");
        require(royaltyFee <= 1000, "Royalty fee too high"); // Max 10%
        require(royaltyRecipient != address(0), "Invalid royalty recipient");

        uint256 deploymentId = _deploymentCounter.current();
        _deploymentCounter.increment();
        
        // Deploy new NFT contract
        NFT nftContract = new NFT(
            name,
            symbol,
            maxSupply,
            mintPrice,
            royaltyRecipient,
            royaltyFee
        );
        
        address contractAddress = address(nftContract);
        
        // Transfer ownership to deployer
        nftContract.transferOwnership(msg.sender);
        
        // Store contract info
        contractInfo[contractAddress] = ContractInfo({
            contractAddress: contractAddress,
            deployer: msg.sender,
            name: name,
            symbol: symbol,
            maxSupply: maxSupply,
            mintPrice: mintPrice,
            deployedAt: block.timestamp,
            isVerified: false
        });
        
        // Update tracking
        userContracts[msg.sender].push(contractAddress);
        allContracts.push(contractAddress);
        totalContracts++;
        totalFeesCollected += deploymentFee;
        
        // Transfer fee to treasury
        payable(treasury).transfer(deploymentFee);
        
        // Refund excess payment
        if (msg.value > deploymentFee) {
            payable(msg.sender).transfer(msg.value - deploymentFee);
        }
        
        emit NFTDeployed(msg.sender, contractAddress, deploymentId, name, symbol);
        emit ContractDeployed(
            contractAddress,
            msg.sender,
            name,
            symbol,
            maxSupply,
            mintPrice
        );
    }
    
    /**
     * @dev Get contracts deployed by a user
     */
    function getUserContracts(address user) external view returns (address[] memory) {
        return userContracts[user];
    }
    
    /**
     * @dev Get contract information
     */
    function getContractInfo(address contractAddress) external view returns (ContractInfo memory) {
        return contractInfo[contractAddress];
    }
    
    /**
     * @dev Get all contracts with pagination
     */
    function getAllContracts(uint256 offset, uint256 limit) external view returns (
        address[] memory contracts,
        uint256 total
    ) {
        total = allContracts.length;
        
        if (offset >= total) {
            return (new address[](0), total);
        }
        
        uint256 end = offset + limit;
        if (end > total) {
            end = total;
        }
        
        contracts = new address[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            contracts[i - offset] = allContracts[i];
        }
        
        return (contracts, total);
    }
    
    /**
     * @dev Get factory statistics
     */
    function getFactoryStats() external view returns (FactoryStats memory) {
        return FactoryStats({
            totalContracts: totalContracts,
            currentDeploymentFee: deploymentFee,
            treasuryAddress: treasury,
            isPaused: paused(),
            totalFeesCollected: totalFeesCollected
        });
    }
    
    /**
     * @dev Update deployment fee (owner only)
     */
    function setDeploymentFee(uint256 newFee) external onlyOwner {
        uint256 oldFee = deploymentFee;
        deploymentFee = newFee;
        emit DeploymentFeeUpdated(oldFee, newFee);
    }
    
    /**
     * @dev Update treasury address (owner only)
     */
    function setTreasury(address newTreasury) external onlyOwner {
        require(newTreasury != address(0), "Invalid treasury address");
        address oldTreasury = treasury;
        treasury = newTreasury;
        emit TreasuryUpdated(oldTreasury, newTreasury);
    }
    
    /**
     * @dev Verify a contract (owner only)
     */
    function verifyContract(address contractAddress) external onlyOwner {
        require(contractInfo[contractAddress].contractAddress != address(0), "Contract not found");
        contractInfo[contractAddress].isVerified = true;
        emit ContractVerified(contractAddress);
    }
    
    /**
     * @dev Pause/unpause the factory (owner only)
     */
    function pause() external onlyOwner {
        _pause();
    }
    
    function unpause() external onlyOwner {
        _unpause();
    }
    
    // ---------------------------
    // WHITELIST MANAGEMENT
    // ---------------------------
    function setWhitelistEnabled(bool enabled) external onlyRole(MANAGER_ROLE) {
        whitelistEnabled = enabled;
    }

    function addToWhitelist(address[] calldata accounts) external onlyRole(MANAGER_ROLE) {
        for (uint256 i = 0; i < accounts.length; i++) {
            _whitelisted[accounts[i]] = true;
            emit WhitelistUpdated(accounts[i], true);
        }
    }

    function removeFromWhitelist(address[] calldata accounts) external onlyRole(MANAGER_ROLE) {
        for (uint256 i = 0; i < accounts.length; i++) {
            _whitelisted[accounts[i]] = false;
            emit WhitelistUpdated(accounts[i], false);
        }
    }

    // ---------------------------
    // FUNDS
    // ---------------------------
    function withdrawFunds() external onlyOwner nonReentrant {
        uint256 amount = address(this).balance;
        require(amount > 0, "No funds");

        payable(treasury).sendValue(amount);
        emit FundsWithdrawn(amount);
    }

    // ---------------------------
    // CONFIGURATION
    // ---------------------------
    function updateDeploymentParameters(
        uint256 _newFee,
        uint256 _newMaxDeployments,
        uint256 _newStartTime,
        uint256 _newEndTime
    ) external onlyRole(MANAGER_ROLE) {
        require(_newEndTime > _newStartTime, "End time must be after start");
        require(_newStartTime > block.timestamp, "Start must be future");

        deploymentFee = _newFee;
        maxDeployments = _newMaxDeployments;
        deploymentStartTime = _newStartTime;
        deploymentEndTime = _newEndTime;

        emit DeploymentParametersUpdated(
            _newFee,
            _newMaxDeployments,
            _newStartTime,
            _newEndTime
        );
    }

    // ---------------------------
    // ROYALTIES
    // ---------------------------
    function updateRoyalty(address _recipient, uint96 _fee) external onlyRole(MANAGER_ROLE) {
        require(_recipient != address(0), "Invalid recipient");
        require(_fee <= 10000, "Royalty too high");
        royaltyRecipient = _recipient;
        royaltyFee = _fee;
    }

    function royaltyInfo(uint256, uint256 salePrice)
        external
        view
        returns (address, uint256)
    {
        return (royaltyRecipient, (salePrice * royaltyFee) / 10000);
    }

    // ---------------------------
    // ACCESS CONTROL HELPERS
    // ---------------------------
    function grantDeployerRole(address account) external onlyRole(MANAGER_ROLE) {
        _grantRole(DEPLOYER_ROLE, account);
    }

    function revokeDeployerRole(address account) external onlyRole(MANAGER_ROLE) {
        _revokeRole(DEPLOYER_ROLE, account);
    }

    // ---------------------------
    // PAUSE
    // ---------------------------
    function setPaused(bool paused) external onlyRole(MANAGER_ROLE) {
        if (paused) _pause();
        else _unpause();
    }

    /**
     * @dev Emergency withdrawal (owner only)
     */
    function emergencyWithdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        payable(owner()).transfer(balance);
    }

    // ---------------------------
    // VIEWS
    // ---------------------------
    function isWhitelisted(address account) external view returns (bool) {
        return _whitelisted[account];
    }

    function getCurrentDeploymentCount() external view returns (uint256) {
        return _deploymentCounter.current();
    }

    function isDeploymentWindowOpen() external view returns (bool) {
        return
            block.timestamp >= deploymentStartTime &&
            block.timestamp <= deploymentEndTime;
    }
}

/**
 * @title RemixFactoryDeployer
 * @dev Self-contained deployer for Remix deployment
 */
contract RemixFactoryDeployer {
    
    address public immutable factory;
    address public immutable treasury;
    
    event FactoryDeployed(address indexed factory, address indexed treasury);
    
    /**
     * @dev Deploy the NFT Factory with treasury set to 0x4260AD9C250cba15D0A2279BC0A0Db4Ad20E03De
     */
    constructor() {
        address _treasury = 0x4260AD9C250cba15D0A2279BC0A0Db4Ad20E03De;
        
        treasury = _treasury;
        
        // Deploy the factory contract
        NFTFactory factoryContract = new NFTFactory(_treasury);
        factory = address(factoryContract);
        
        emit FactoryDeployed(factory, treasury);
    }
    
    /**
     * @dev Get factory address
     */
    function getFactory() external view returns (address) {
        return factory;
    }
    
    /**
     * @dev Get treasury address
     */
    function getTreasury() external view returns (address) {
        return treasury;
    }
}