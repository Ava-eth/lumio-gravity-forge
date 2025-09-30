// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";

/// @notice Factory that deploys NFT collections
contract NFTCollectionFactory is Ownable {
    address public constant TREASURY = 0x4260AD9C250cba15D0A2279BC0A0Db4Ad20E03De;

    // Fees (configurable by owner)
    uint256 public deploymentFee = 1000 ether;   // fixed by default
    uint256 public collectionFee = 500 ether;    // flat per collection
    uint256 public platformMintFee = 50 ether;   // per NFT minted

    address[] public deployedCollections;

    event CollectionDeployed(
        address indexed collectionAddress,
        string name,
        string symbol,
        address deployer
    );

    event FeesUpdated(uint256 deploymentFee, uint256 collectionFee, uint256 platformMintFee);

    constructor() Ownable(msg.sender) {}

    /// @notice Owner can update fee amounts
    function setFees(uint256 _deploymentFee, uint256 _collectionFee, uint256 _platformMintFee) external onlyOwner {
        deploymentFee = _deploymentFee;
        collectionFee = _collectionFee;
        platformMintFee = _platformMintFee;
        emit FeesUpdated(_deploymentFee, _collectionFee, _platformMintFee);
    }

    function createCollection(
        string memory _name,
        string memory _symbol,
        string memory baseURI_,
        uint96 _royaltyFee, // e.g., 500 = 5%
        address _royaltyReceiver,
        uint256 _mintPrice,
        uint256 _maxSupply
    ) external payable {
        // Validate inputs
        require(bytes(_name).length > 0 && bytes(_name).length <= 50, "Invalid name");
        require(bytes(_symbol).length > 0 && bytes(_symbol).length <= 10, "Invalid symbol");
        require(_maxSupply > 0 && _maxSupply <= 1000000, "Invalid supply");
        require(_royaltyReceiver != address(0), "Invalid receiver");
        require(_royaltyFee <= 10000, "Royalty > 100%");
        
        uint256 totalFee = deploymentFee + collectionFee;
        require(msg.value >= totalFee, "Insufficient deployment fee");

        // Deploy collection with explicit gas forwarding
        NFTCollection newCollection;
        try new NFTCollection(
            _name,
            _symbol,
            baseURI_,
            _royaltyFee,
            _royaltyReceiver,
            msg.sender,
            _mintPrice,
            _maxSupply,
            platformMintFee
        ) returns (NFTCollection _newCollection) {
            newCollection = _newCollection;
        } catch Error(string memory reason) {
            revert(string(abi.encodePacked("Deploy failed: ", reason)));
        } catch {
            revert("Deploy failed: unknown error");
        }

        deployedCollections.push(address(newCollection));
        
        emit CollectionDeployed(
            address(newCollection),
            _name,
            _symbol,
            msg.sender
        );

        // Transfer fees to treasury
        (bool success, ) = payable(TREASURY).call{value: totalFee}("");
        require(success, "Fee transfer failed");

        // Refund excess
        uint256 excess = msg.value - totalFee;
        if (excess > 0) {
            (bool refundSuccess, ) = payable(msg.sender).call{value: excess}("");
            require(refundSuccess, "Refund failed");
        }
    }

    function getDeployedCollections() external view returns (address[] memory) {
        return deployedCollections;
    }
}

/// @notice Individual NFT Collection
contract NFTCollection is ERC721, ERC2981, Ownable {
    address public constant TREASURY = 0x4260AD9C250cba15D0A2279BC0A0Db4Ad20E03De;
    uint256 public platformMintFee;

    string private baseURI_;
    uint256 public tokenCounter;
    uint256 public mintPrice;
    uint256 public maxSupply;
    bool public mintEnabled;
    bool public whitelistEnabled;

    mapping(address => bool) public whitelist;

    event MintStateUpdated(bool enabled);
    event WhitelistStateUpdated(bool enabled);
    event BaseURIUpdated(string newBaseURI);
    event Withdrawn(address indexed to, uint256 amount);
    event WhitelistUpdated(address indexed account, bool whitelisted);

    constructor(
        string memory _name,
        string memory _symbol,
        string memory baseURI,
        uint96 _royaltyFee,
        address _royaltyReceiver,
        address initialOwner,
        uint256 _mintPrice,
        uint256 _maxSupply,
        uint256 _platformMintFee
    ) ERC721(_name, _symbol) Ownable(initialOwner) {
        baseURI_ = baseURI;
        _setDefaultRoyalty(_royaltyReceiver, _royaltyFee);
        mintPrice = _mintPrice;
        maxSupply = _maxSupply;
        mintEnabled = false;
        whitelistEnabled = false;
        platformMintFee = _platformMintFee;
    }

    // -----------------
    //   Minting Logic
    // -----------------
    function mint(uint256 amount) external payable {
        require(mintEnabled, "Minting disabled");
        require(amount > 0, "Must mint at least 1");
        require(tokenCounter + amount <= maxSupply, "Exceeds max supply");

        uint256 totalMintCost = mintPrice * amount;
        uint256 platformFee = platformMintFee * amount;
        require(msg.value >= totalMintCost + platformFee, "Insufficient ETH sent");

        if (whitelistEnabled) {
            require(whitelist[msg.sender], "Not whitelisted");
        }

        // Mint NFTs
        for (uint256 i = 0; i < amount; i++) {
            _safeMint(msg.sender, tokenCounter);
            tokenCounter++;
        }

        // Transfer platform fee to treasury
        payable(TREASURY).transfer(platformFee);

        // Refund excess ETH (if user overpaid)
        uint256 expected = totalMintCost + platformFee;
        if (msg.value > expected) {
            payable(msg.sender).transfer(msg.value - expected);
        }
    }

    /// @notice Owner can mint without paying (giveaways, reserves, etc.)
    function ownerMint(address to, uint256 amount) external onlyOwner {
        require(tokenCounter + amount <= maxSupply, "Exceeds max supply");

        for (uint256 i = 0; i < amount; i++) {
            _safeMint(to, tokenCounter);
            tokenCounter++;
        }
    }

    // -----------------
    //   Admin Controls
    // -----------------
    function setBaseURI(string memory newURI) external onlyOwner {
        baseURI_ = newURI;
        emit BaseURIUpdated(newURI);
    }

    function toggleMinting(bool enabled) external onlyOwner {
        mintEnabled = enabled;
        emit MintStateUpdated(enabled);
    }

    function toggleWhitelist(bool enabled) external onlyOwner {
        whitelistEnabled = enabled;
        emit WhitelistStateUpdated(enabled);
    }

    function updateWhitelist(address account, bool allowed) external onlyOwner {
        whitelist[account] = allowed;
        emit WhitelistUpdated(account, allowed);
    }

    function setMintPrice(uint256 newPrice) external onlyOwner {
        mintPrice = newPrice;
    }

    function withdraw(address payable to) external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "Nothing to withdraw");
        to.transfer(balance);
        emit Withdrawn(to, balance);
    }

    // -----------------
    //   Metadata
    // -----------------
    function _baseURI() internal view override returns (string memory) {
        return baseURI_;
    }

    // -----------------
    //   Royalty + ERC721
    // -----------------
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC2981)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
