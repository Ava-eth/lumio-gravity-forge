// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MigratedNFT
 * @notice New Fuglys collection — receives migrated NFTs with matching token IDs.
 *
 * Security hardening (Slither audit pass):
 *  ✅ Ownable(msg.sender) — OZ v5 requires explicit initial owner
 *  ✅ migrationContract immutability option via lock()
 *  ✅ Zero-address checks on setMigrationContract
 *  ✅ Event emissions for all state changes
 *  ✅ setBaseURI emits event for off-chain indexers
 */
contract MigratedNFT is ERC721Enumerable, Ownable {

    string private baseTokenURI;
    address public migrationContract;
    bool public migrationLocked;

    // ── Events ────────────────────────────────────────────────
    event MigrationContractSet(address indexed oldAddr, address indexed newAddr);
    event MigrationLocked(address indexed lockedContract);
    event BaseURIUpdated(string newURI);

    // ── Errors ────────────────────────────────────────────────
    error ZeroAddress();
    error MigrationAlreadyLocked();
    error NotMigrationContract();

    constructor(
        string memory name_,
        string memory symbol_,
        string memory baseURI_
    ) ERC721(name_, symbol_) Ownable(msg.sender) {
        baseTokenURI = baseURI_;
    }

    modifier onlyMigration() {
        if (msg.sender != migrationContract) revert NotMigrationContract();
        _;
    }

    /**
     * @notice Set the migration contract address.
     * @dev Cannot be called after lockMigration().
     */
    function setMigrationContract(address _migration) external onlyOwner {
        if (_migration == address(0)) revert ZeroAddress();
        if (migrationLocked) revert MigrationAlreadyLocked();

        address old = migrationContract;
        migrationContract = _migration;
        emit MigrationContractSet(old, _migration);
    }

    /**
     * @notice Permanently lock the migration contract address.
     *         Prevents owner from swapping it to a malicious contract later.
     */
    function lockMigration() external onlyOwner {
        if (migrationContract == address(0)) revert ZeroAddress();
        if (migrationLocked) revert MigrationAlreadyLocked();

        migrationLocked = true;
        emit MigrationLocked(migrationContract);
    }

    /**
     * @notice Mint a migrated NFT — callable only by the migration contract.
     */
    function mintMigrated(address to, uint256 tokenId) external onlyMigration {
        _mint(to, tokenId);
    }

    function setBaseURI(string memory newURI) external onlyOwner {
        baseTokenURI = newURI;
        emit BaseURIUpdated(newURI);
    }

    function _baseURI() internal view override returns (string memory) {
        return baseTokenURI;
    }
}
