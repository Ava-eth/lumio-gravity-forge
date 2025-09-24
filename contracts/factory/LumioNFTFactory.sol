// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./LumioNFT.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";

/**
 * @title LumioNFTFactory
 * @dev Factory contract for deploying Lumio NFT contracts
 */
contract LumioNFTFactory is Ownable, ReentrancyGuard, Pausable {
    
    // Deployment fee in wei
    uint256 public deploymentFee = 1000 ether; // 1000 G tokens
    
    // Maximum values for validation
    uint256 public constant MAX_SUPPLY_LIMIT = 1000000; // 1M NFTs max
    uint256 public constant MAX_ROYALTY_FEE = 1000; // 10% max royalty
    
    // Treasury address for collecting fees
    address public treasury;
    
    // Admin addresses that can deploy for free
    mapping(address => bool) public adminAddresses;
    
    // Deployed contracts tracking
    mapping(address => address[]) public userContracts;
    mapping(address => ContractInfo) public contractInfo;
    address[] public allContracts;
    
    struct ContractInfo {
        address creator;
        string name;
        string symbol;
        uint256 maxSupply;
        uint256 mintPrice;
        uint256 royaltyFee;
        uint256 deployedAt;
        bool isActive;
    }
    
    // Events
    event ContractDeployed(
        address indexed creator,
        address indexed contractAddress,
        string name,
        string symbol,
        uint256 maxSupply,
        uint256 mintPrice,
        uint256 royaltyFee
    );
    
    event DeploymentFeeUpdated(uint256 oldFee, uint256 newFee);
    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event ContractStatusUpdated(address indexed contractAddress, bool isActive);
    
    /**
     * @dev Constructor
     * @param _treasury Address to receive deployment fees
     */
    constructor(address _treasury) {
        require(_treasury != address(0), "Invalid treasury address");
        treasury = _treasury;
        
        // Set deployer as admin
        adminAddresses[msg.sender] = true;
    }
    
    /**
     * @dev Deploy a new NFT contract
     * @param _name Name of the NFT collection
     * @param _symbol Symbol of the NFT collection
     * @param _maxSupply Maximum number of NFTs that can be minted
     * @param _mintPrice Price to mint each NFT (in wei)
     * @param _royaltyFee Royalty fee in basis points (e.g., 500 = 5%)
     * @param _royaltyRecipient Address to receive royalties
     */
    function deployNFTContract(
        string memory _name,
        string memory _symbol,
        uint256 _maxSupply,
        uint256 _mintPrice,
        uint256 _royaltyFee,
        address _royaltyRecipient
    ) external payable nonReentrant whenNotPaused returns (address) {
        // Check deployment fee (admins can deploy for free)
        if (!adminAddresses[msg.sender]) {
            require(msg.value >= deploymentFee, "Insufficient deployment fee");
        }
        require(bytes(_name).length > 0, "Name cannot be empty");
        require(bytes(_symbol).length > 0, "Symbol cannot be empty");
        require(_maxSupply > 0 && _maxSupply <= MAX_SUPPLY_LIMIT, "Invalid max supply");
        require(_royaltyFee <= MAX_ROYALTY_FEE, "Royalty fee too high");
        require(_royaltyRecipient != address(0), "Invalid royalty recipient");
        
        // Deploy new NFT contract
        LumioNFT newContract = new LumioNFT(
            _name,
            _symbol,
            _maxSupply,
            _mintPrice,
            _royaltyFee,
            _royaltyRecipient,
            msg.sender // Contract owner
        );
        
        address contractAddress = address(newContract);
        
        // Store contract information
        contractInfo[contractAddress] = ContractInfo({
            creator: msg.sender,
            name: _name,
            symbol: _symbol,
            maxSupply: _maxSupply,
            mintPrice: _mintPrice,
            royaltyFee: _royaltyFee,
            deployedAt: block.timestamp,
            isActive: true
        });
        
        // Track contracts by user
        userContracts[msg.sender].push(contractAddress);
        allContracts.push(contractAddress);
        
        // Transfer deployment fee to treasury
        if (msg.value > 0) {
            (bool success, ) = treasury.call{value: msg.value}("");
            require(success, "Fee transfer failed");
        }
        
        emit ContractDeployed(
            msg.sender,
            contractAddress,
            _name,
            _symbol,
            _maxSupply,
            _mintPrice,
            _royaltyFee
        );
        
        return contractAddress;
    }
    
    /**
     * @dev Get contracts deployed by a user
     * @param user Address of the user
     */
    function getUserContracts(address user) external view returns (address[] memory) {
        return userContracts[user];
    }
    
    /**
     * @dev Get total number of deployed contracts
     */
    function getTotalContracts() external view returns (uint256) {
        return allContracts.length;
    }
    
    /**
     * @dev Get contract information
     * @param contractAddress Address of the deployed contract
     */
    function getContractInfo(address contractAddress) 
        external 
        view 
        returns (ContractInfo memory) 
    {
        return contractInfo[contractAddress];
    }
    
    /**
     * @dev Get contracts deployed by user with pagination
     * @param user Address of the user
     * @param offset Starting index
     * @param limit Number of contracts to return
     */
    function getUserContractsPaginated(
        address user, 
        uint256 offset, 
        uint256 limit
    ) external view returns (address[] memory, uint256) {
        address[] memory contracts = userContracts[user];
        uint256 total = contracts.length;
        
        if (offset >= total) {
            return (new address[](0), total);
        }
        
        uint256 end = offset + limit;
        if (end > total) {
            end = total;
        }
        
        address[] memory result = new address[](end - offset);
        for (uint256 i = 0; i < end - offset; i++) {
            result[i] = contracts[offset + i];
        }
        
        return (result, total);
    }
    
    /**
     * @dev Get all contracts with pagination
     * @param offset Starting index
     * @param limit Number of contracts to return
     */
    function getAllContractsPaginated(
        uint256 offset, 
        uint256 limit
    ) external view returns (address[] memory, uint256) {
        uint256 total = allContracts.length;
        
        if (offset >= total) {
            return (new address[](0), total);
        }
        
        uint256 end = offset + limit;
        if (end > total) {
            end = total;
        }
        
        address[] memory result = new address[](end - offset);
        for (uint256 i = 0; i < end - offset; i++) {
            result[i] = allContracts[offset + i];
        }
        
        return (result, total);
    }
    
    // ============ ADMIN FUNCTIONS ============
    
    /**
     * @dev Set deployment fee
     * @param _newFee New deployment fee in wei
     */
    function setDeploymentFee(uint256 _newFee) external onlyOwner {
        uint256 oldFee = deploymentFee;
        deploymentFee = _newFee;
        emit DeploymentFeeUpdated(oldFee, _newFee);
    }
    
    /**
     * @dev Set treasury address
     * @param _newTreasury New treasury address
     */
    function setTreasury(address _newTreasury) external onlyOwner {
        require(_newTreasury != address(0), "Invalid treasury address");
        address oldTreasury = treasury;
        treasury = _newTreasury;
        emit TreasuryUpdated(oldTreasury, _newTreasury);
    }
    
    /**
     * @dev Pause contract deployments
     */
    function pause() external onlyOwner {
        _pause();
    }
    
    /**
     * @dev Unpause contract deployments
     */
    function unpause() external onlyOwner {
        _unpause();
    }
    
    /**
     * @dev Add or remove admin address
     * @param admin Address to update admin status for
     * @param isAdmin Whether the address should be an admin
     */
    function setAdminAddress(address admin, bool isAdmin) external onlyOwner {
        require(admin != address(0), "Invalid admin address");
        adminAddresses[admin] = isAdmin;
    }
    
    /**
     * @dev Check if an address is an admin
     * @param account Address to check
     */
    function isAdmin(address account) external view returns (bool) {
        return adminAddresses[account];
    }
    
    /**
     * @dev Update contract status (for moderation)
     * @param contractAddress Address of the contract
     * @param isActive Whether the contract should be marked as active
     */
    function updateContractStatus(address contractAddress, bool isActive) external onlyOwner {
        require(contractInfo[contractAddress].creator != address(0), "Contract not found");
        contractInfo[contractAddress].isActive = isActive;
        emit ContractStatusUpdated(contractAddress, isActive);
    }
    
    /**
     * @dev Emergency withdraw funds
     */
    function emergencyWithdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        
        (bool success, ) = treasury.call{value: balance}("");
        require(success, "Withdrawal failed");
    }
    
    // ============ VIEW FUNCTIONS ============
    
    /**
     * @dev Get factory statistics
     */
    function getFactoryStats() external view returns (
        uint256 totalContracts,
        uint256 currentDeploymentFee,
        address treasuryAddress,
        bool isPaused
    ) {
        return (
            allContracts.length,
            deploymentFee,
            treasury,
            paused()
        );
    }
    
    /**
     * @dev Check if a contract was deployed by this factory
     * @param contractAddress Address to check
     */
    function isFactoryContract(address contractAddress) external view returns (bool) {
        return contractInfo[contractAddress].creator != address(0);
    }
}