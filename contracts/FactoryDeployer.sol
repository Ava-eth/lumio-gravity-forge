// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./factory/LumioNFTFactory.sol";

/**
 * @title Deploy Script for Lumio NFT Factory
 * @dev This contract deploys the LumioNFTFactory with proper configuration
 */
contract FactoryDeployer {
    
    address public immutable factory;
    address public immutable treasury;
    
    event FactoryDeployed(address indexed factory, address indexed treasury);
    
    /**
     * @dev Deploy the NFT Factory
     * @param _treasury Treasury address to receive deployment fees
     */
    constructor(address _treasury) {
        require(_treasury != address(0), "Invalid treasury address");
        
        treasury = _treasury;
        
        // Deploy the factory contract
        LumioNFTFactory factoryContract = new LumioNFTFactory(_treasury);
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