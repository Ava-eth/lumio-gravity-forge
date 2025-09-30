// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable2Step.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";
import "@openzeppelin/contracts/utils/Address.sol";
import "./LumioNFT.sol";

/**
 * @title LumioNFTFactory 
 * @dev Advanced factory contract for deploying standardized NFT contracts
 */
contract LumioNFTFactory is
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
        LumioNFT nftContract = new LumioNFT(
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