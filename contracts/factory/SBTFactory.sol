// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./Sbt.sol";

contract SBTFactory {
    event SBTDeployed(address indexed creator, address sbtAddress);

    address[] public allSBTs;

    function createSBT(
        string memory _name,
        string memory _symbol,
        bool _burnable,
        bool _revocable
    ) external returns (address) {
        // Deploy new SBT with msg.sender as owner
        SoulboundToken sbt = new SoulboundToken(
            _name,
            _symbol,
            _burnable,
            _revocable,
            msg.sender
        );

        allSBTs.push(address(sbt));
        emit SBTDeployed(msg.sender, address(sbt));

        return address(sbt);
    }

    function getAllSBTs() external view returns (address[] memory) {
        return allSBTs;
    }
}
