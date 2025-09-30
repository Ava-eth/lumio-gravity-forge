// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./LumioNFTFactory.sol";

/**
 * @title FactoryDeployer
 * @dev Simple deployer for the NFT Factory with fixed treasury
 */
contract FactoryDeployer {
    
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