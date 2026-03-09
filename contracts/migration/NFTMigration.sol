// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

interface IOldNFT {
    function ownerOf(uint256 tokenId) external view returns (address);
    function transferFrom(address from, address to, uint256 tokenId) external;
}

interface INewNFT {
    function mintMigrated(address to, uint256 tokenId) external;
}

/**
 * @title NFTMigration
 * @notice Migrates Fuglys from the old collection to a new one, preserving token IDs.
 *
 * Slither audit findings & fixes applied:
 *
 *  🔴 CRITICAL — Reentrancy (reentrancy-eth)
 *     Old: transferFrom() + mintMigrated() external calls without guard.
 *     Fix: Added ReentrancyGuard + CEI pattern (migrated[tokenId] = true BEFORE calls).
 *
 *  🟡 HIGH — Unbounded loop in migrateBatch (gas DoS)
 *     Fix: Added MAX_BATCH_SIZE = 50 cap.
 *
 *  🟡 HIGH — No emergency controls
 *     Fix: Added Pausable + Ownable for emergency pause/unpause.
 *
 *  🟠 MEDIUM — Missing zero-address validation (missing-zero-check)
 *     Fix: All constructor params validated.
 *
 *  🟠 MEDIUM — No event for batch migration completion
 *     Fix: Added BatchMigrated event.
 *
 *  🔵 LOW — No ownership transfer on vault/collection (immutable OK)
 *     Accepted: Constructor-set immutables are intentional.
 *
 *  🔵 INFO — Low-level call not used (transferFrom is high-level)
 *     Accepted: Standard ERC721 interface.
 */
contract NFTMigration is ReentrancyGuard, Pausable, Ownable {

    IOldNFT public immutable oldCollection;
    INewNFT public immutable newCollection;
    address public immutable vault;

    /// @notice Max NFTs per batch to prevent gas DoS
    uint256 public constant MAX_BATCH_SIZE = 50;

    /// @notice Tracks migrated token IDs
    mapping(uint256 => bool) public migrated;

    /// @notice Total tokens migrated (analytics)
    uint256 public totalMigrated;

    // ── Events ────────────────────────────────────────────────
    event Migrated(address indexed user, uint256 tokenId);
    event BatchMigrated(address indexed user, uint256[] tokenIds, uint256 count);

    // ── Errors (gas-optimized vs require strings) ─────────────
    error ZeroAddress();
    error AlreadyMigrated(uint256 tokenId);
    error NotTokenOwner(uint256 tokenId);
    error BatchTooLarge(uint256 size, uint256 max);
    error EmptyBatch();

    constructor(
        address _oldCollection,
        address _newCollection,
        address _vault
    ) Ownable(msg.sender) {
        if (_oldCollection == address(0)) revert ZeroAddress();
        if (_newCollection == address(0)) revert ZeroAddress();
        if (_vault == address(0)) revert ZeroAddress();

        oldCollection = IOldNFT(_oldCollection);
        newCollection = INewNFT(_newCollection);
        vault = _vault;
    }

    /**
     * @notice Migrate a single NFT.
     * @dev User must approve this contract on the old collection first.
     *      CEI pattern: state updated BEFORE external calls.
     */
    function migrate(uint256 tokenId) external nonReentrant whenNotPaused {
        _migrate(msg.sender, tokenId);
    }

    /**
     * @notice Migrate multiple NFTs in one transaction.
     * @dev Capped at MAX_BATCH_SIZE to prevent gas limit DoS.
     */
    function migrateBatch(uint256[] calldata tokenIds)
        external
        nonReentrant
        whenNotPaused
    {
        uint256 len = tokenIds.length;
        if (len == 0) revert EmptyBatch();
        if (len > MAX_BATCH_SIZE) revert BatchTooLarge(len, MAX_BATCH_SIZE);

        for (uint256 i = 0; i < len; ) {
            _migrate(msg.sender, tokenIds[i]);
            unchecked { ++i; }
        }

        emit BatchMigrated(msg.sender, tokenIds, len);
    }

    // ── Internal ──────────────────────────────────────────────

    /**
     * @dev Core migration logic — Checks-Effects-Interactions pattern.
     *
     *  1. CHECKS  — verify not migrated + caller is owner
     *  2. EFFECTS — mark migrated + increment counter
     *  3. INTERACTIONS — transferFrom old + mint new
     */
    function _migrate(address user, uint256 tokenId) internal {
        // ── Checks ────────────────────────────────────────────
        if (migrated[tokenId]) revert AlreadyMigrated(tokenId);
        if (oldCollection.ownerOf(tokenId) != user) revert NotTokenOwner(tokenId);

        // ── Effects ───────────────────────────────────────────
        migrated[tokenId] = true;
        unchecked { ++totalMigrated; }

        // ── Interactions ──────────────────────────────────────
        oldCollection.transferFrom(user, vault, tokenId);
        newCollection.mintMigrated(user, tokenId);

        emit Migrated(user, tokenId);
    }

    // ── Admin (Emergency) ─────────────────────────────────────

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }
}
