# Smart Contract Upgrade & Timelock Implementation Guide

## Table of Contents
1. [Overview](#overview)
2. [Why Event Listeners Matter](#event-listeners)
3. [Upgrade Patterns](#upgrade-patterns)
4. [Timelock Implementation](#timelock-implementation)
5. [Step-by-Step Implementation](#implementation)
6. [Security Best Practices](#security)

---

## Overview

This guide covers upgrading your NFT Factory, Marketplace, ERC20 Factory, and Staking contracts with advanced features including timelocks and upgrade mechanisms.

### Current Contract Addresses (Gravity Alpha Mainnet)
- **NFT Factory**: `0x445C9Eb92Ae7451144C6d32068274fBd8d1d6bcD`
- **Marketplace**: `0xAa5528414ce0088f401B8E6553f94c64D36522a9`
- **ERC20 Factory**: `0x03d6d90635454adc650ebbf2e7f3cc6cbe3ce5c0`
- **NFT Staking**: `0xa88e9323c6a29f885cab088177be94a2bae46240`

---

## Event Listeners

### Why Events Are Critical

**Events are the backbone of blockchain monitoring and off-chain integration.**

```solidity
// ❌ BAD: No events
function transferNFT(address to, uint256 tokenId) external {
    _transfer(msg.sender, to, tokenId);
}

// ✅ GOOD: Emits events for tracking
event NFTTransferred(address indexed from, address indexed to, uint256 indexed tokenId, uint256 timestamp);

function transferNFT(address to, uint256 tokenId) external {
    _transfer(msg.sender, to, tokenId);
    emit NFTTransferred(msg.sender, to, tokenId, block.timestamp);
}
```

### Benefits of Proper Event Logging

1. **Frontend Real-Time Updates**: Your React app can listen to events and update UI instantly
2. **Activity Tracking**: Build user dashboards showing all on-chain activities
3. **Analytics**: Track marketplace volume, sales, mints, etc.
4. **Notifications**: Alert users when someone buys their NFT, bids on auction, etc.
5. **Data Indexing**: Services like The Graph use events to index blockchain data
6. **Debugging**: Easier to trace transaction history and state changes

### Event Best Practices

```solidity
// 1. Index frequently queried parameters (max 3 indexed params)
event CollectionDeployed(
    address indexed collection,
    address indexed deployer,
    string name,
    string symbol,
    uint256 timestamp
);

// 2. Include all relevant data
event NFTListed(
    address indexed collection,
    uint256 indexed tokenId,
    address indexed seller,
    uint256 price,
    bool isPrivate,
    address allowedBuyer,
    uint256 listedAt
);

// 3. Emit events AFTER state changes
function buyNFT(address collection, uint256 tokenId) external payable {
    // ... validation ...
    
    // State changes first
    listing.active = false;
    _transfer(address(this), msg.sender, tokenId);
    
    // Then emit events
    emit NFTSold(collection, tokenId, msg.sender, listing.price, block.timestamp);
    emit NFTTransferred(address(this), msg.sender, tokenId, block.timestamp);
}
```

---

## Upgrade Patterns

### 1. Transparent Proxy Pattern (Recommended for Most Cases)

**How it works:**
- Proxy contract holds state and delegates calls to implementation
- Admin can upgrade implementation without losing state
- Users always interact with same proxy address

**Pros:**
- Battle-tested (used by OpenZeppelin)
- Preserves contract address
- Can fix bugs and add features
- State is preserved

**Cons:**
- More complex deployment
- Higher gas costs
- Storage collisions if not careful

### 2. UUPS (Universal Upgradeable Proxy Standard)

**How it works:**
- Similar to Transparent Proxy but upgrade logic is in implementation
- More gas efficient
- Implementation contract controls upgrades

**Pros:**
- Lower deployment cost
- More gas efficient
- Still preserves state

**Cons:**
- Risk of bricking contract if upgrade function has bugs
- Slightly more complex

### 3. Diamond Pattern (EIP-2535)

**How it works:**
- Multiple implementation contracts (facets)
- Can upgrade individual facets
- Shared storage

**Pros:**
- Bypass 24KB contract size limit
- Granular upgrades
- Extremely flexible

**Cons:**
- Very complex
- Overkill for most projects
- Higher learning curve

### 4. Timelock Pattern (Governance)

**How it works:**
- Admin actions queued in timelock
- Minimum delay (e.g., 2 days) before execution
- Community can review changes before they go live

**Pros:**
- Community transparency
- Emergency exit window
- Builds trust

**Cons:**
- Slower to respond to critical bugs
- More complex governance

---

## Timelock Implementation

### Basic Timelock Contract

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

contract Timelock is Ownable {
    uint256 public constant MINIMUM_DELAY = 2 days;
    uint256 public constant MAXIMUM_DELAY = 30 days;
    
    mapping(bytes32 => bool) public queuedTransactions;
    
    event TransactionQueued(
        bytes32 indexed txHash,
        address indexed target,
        uint256 value,
        string signature,
        bytes data,
        uint256 executeTime
    );
    
    event TransactionExecuted(
        bytes32 indexed txHash,
        address indexed target,
        uint256 value,
        string signature,
        bytes data,
        uint256 executeTime
    );
    
    event TransactionCancelled(bytes32 indexed txHash);
    
    constructor() Ownable(msg.sender) {}
    
    function queueTransaction(
        address target,
        uint256 value,
        string memory signature,
        bytes memory data,
        uint256 executeTime
    ) external onlyOwner returns (bytes32) {
        require(
            executeTime >= block.timestamp + MINIMUM_DELAY,
            "Must satisfy minimum delay"
        );
        
        bytes32 txHash = keccak256(
            abi.encode(target, value, signature, data, executeTime)
        );
        
        queuedTransactions[txHash] = true;
        
        emit TransactionQueued(
            txHash,
            target,
            value,
            signature,
            data,
            executeTime
        );
        
        return txHash;
    }
    
    function executeTransaction(
        address target,
        uint256 value,
        string memory signature,
        bytes memory data,
        uint256 executeTime
    ) external payable onlyOwner returns (bytes memory) {
        bytes32 txHash = keccak256(
            abi.encode(target, value, signature, data, executeTime)
        );
        
        require(queuedTransactions[txHash], "Transaction not queued");
        require(block.timestamp >= executeTime, "Too early");
        require(block.timestamp <= executeTime + 7 days, "Transaction stale");
        
        queuedTransactions[txHash] = false;
        
        bytes memory callData;
        if (bytes(signature).length == 0) {
            callData = data;
        } else {
            callData = abi.encodePacked(
                bytes4(keccak256(bytes(signature))),
                data
            );
        }
        
        (bool success, bytes memory returnData) = target.call{value: value}(
            callData
        );
        require(success, "Transaction execution reverted");
        
        emit TransactionExecuted(
            txHash,
            target,
            value,
            signature,
            data,
            executeTime
        );
        
        return returnData;
    }
    
    function cancelTransaction(
        address target,
        uint256 value,
        string memory signature,
        bytes memory data,
        uint256 executeTime
    ) external onlyOwner {
        bytes32 txHash = keccak256(
            abi.encode(target, value, signature, data, executeTime)
        );
        
        queuedTransactions[txHash] = false;
        
        emit TransactionCancelled(txHash);
    }
}
```

---

## Step-by-Step Implementation

### Option A: Fresh Contracts with Built-in Upgrade + Timelock

#### 1. Install Dependencies

```bash
npm install --save-dev @openzeppelin/contracts-upgradeable @openzeppelin/hardhat-upgrades
```

#### 2. Create Upgradeable NFT Factory

```solidity
// contracts/NFTFactoryV2.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";

contract NFTFactoryV2 is Initializable, UUPSUpgradeable, OwnableUpgradeable {
    // State variables
    address[] public deployedCollections;
    address public treasury;
    address public timelock;
    
    uint256 public constant DEPLOYMENT_FEE = 1000 ether;
    uint256 public constant COLLECTION_FEE = 500 ether;
    uint256 public constant NFT_FEE = 50 ether;
    
    // Events (CRITICAL!)
    event CollectionDeployed(
        address indexed collection,
        address indexed deployer,
        string name,
        string symbol,
        uint256 timestamp
    );
    
    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event TimelockUpdated(address indexed oldTimelock, address indexed newTimelock);
    event TreasuryWithdrawn(address indexed treasury, uint256 amount);
    event FactoryUpgraded(address indexed implementation, uint256 timestamp);
    
    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }
    
    function initialize(address _timelock) public initializer {
        __Ownable_init(msg.sender);
        __UUPSUpgradeable_init();
        
        treasury = address(this);
        timelock = _timelock;
    }
    
    // Only timelock can authorize upgrades
    function _authorizeUpgrade(address newImplementation) 
        internal 
        override 
        onlyOwner 
    {
        require(msg.sender == timelock, "Only timelock can upgrade");
        emit FactoryUpgraded(newImplementation, block.timestamp);
    }
    
    function setTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "Invalid address");
        address oldTreasury = treasury;
        treasury = _treasury;
        emit TreasuryUpdated(oldTreasury, _treasury);
    }
    
    function setTimelock(address _timelock) external onlyOwner {
        require(_timelock != address(0), "Invalid address");
        address oldTimelock = timelock;
        timelock = _timelock;
        emit TimelockUpdated(oldTimelock, _timelock);
    }
    
    // ... rest of factory logic ...
    
    function createCollection(
        string memory _name,
        string memory _symbol,
        string memory _baseURI,
        uint96 _royaltyFee,
        address _royaltyReceiver,
        uint256 _mintPrice,
        uint256 _maxSupply
    ) external payable {
        require(msg.value >= DEPLOYMENT_FEE + COLLECTION_FEE, "Insufficient fee");
        
        // Deploy collection logic...
        
        emit CollectionDeployed(
            address(newCollection),
            msg.sender,
            _name,
            _symbol,
            block.timestamp
        );
    }
    
    function withdrawTreasury() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds");
        
        payable(treasury).transfer(balance);
        emit TreasuryWithdrawn(treasury, balance);
    }
}
```

#### 3. Deployment Script

```typescript
// scripts/deploy-upgradeable-factory.ts
import { ethers, upgrades } from "hardhat";

async function main() {
  console.log("Deploying Timelock...");
  const Timelock = await ethers.getContractFactory("Timelock");
  const timelock = await Timelock.deploy();
  await timelock.waitForDeployment();
  console.log("Timelock deployed to:", await timelock.getAddress());

  console.log("\nDeploying Upgradeable NFT Factory...");
  const NFTFactoryV2 = await ethers.getContractFactory("NFTFactoryV2");
  const factory = await upgrades.deployProxy(
    NFTFactoryV2,
    [await timelock.getAddress()],
    { initializer: "initialize", kind: "uups" }
  );
  await factory.waitForDeployment();
  console.log("NFT Factory Proxy deployed to:", await factory.getAddress());

  // Transfer ownership to timelock
  console.log("\nTransferring ownership to Timelock...");
  const tx = await factory.transferOwnership(await timelock.getAddress());
  await tx.wait();
  console.log("Ownership transferred!");

  console.log("\n=== DEPLOYMENT COMPLETE ===");
  console.log("Timelock:", await timelock.getAddress());
  console.log("NFT Factory Proxy:", await factory.getAddress());
  console.log("\nSave these addresses to src/config/contracts.ts");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
```

#### 4. Upgrade Script

```typescript
// scripts/upgrade-factory.ts
import { ethers, upgrades } from "hardhat";

async function main() {
  const PROXY_ADDRESS = "0xYourProxyAddress"; // From previous deployment
  
  console.log("Upgrading NFT Factory...");
  const NFTFactoryV3 = await ethers.getContractFactory("NFTFactoryV3");
  
  const upgraded = await upgrades.upgradeProxy(PROXY_ADDRESS, NFTFactoryV3);
  await upgraded.waitForDeployment();
  
  console.log("NFT Factory upgraded!");
  console.log("Proxy address (unchanged):", await upgraded.getAddress());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
```

---

## Security Best Practices

### 1. Storage Layout

**⚠️ CRITICAL: Never change storage variable order in upgrades!**

```solidity
// V1
contract FactoryV1 {
    address public treasury;  // slot 0
    uint256 public fee;       // slot 1
}

// ❌ BAD V2 - Changes order
contract FactoryV2 {
    uint256 public fee;       // NOW slot 0 - WRONG!
    address public treasury;  // NOW slot 1 - WRONG!
}

// ✅ GOOD V2 - Preserves order and adds new variables
contract FactoryV2 {
    address public treasury;  // slot 0 (unchanged)
    uint256 public fee;       // slot 1 (unchanged)
    address public timelock;  // slot 2 (NEW)
}
```

### 2. Initialization

```solidity
// ✅ Protect initializers
function initialize() public initializer {
    __Ownable_init(msg.sender);
    // ...
}

// ✅ Disable constructors in upgradeable contracts
/// @custom:oz-upgrades-unsafe-allow constructor
constructor() {
    _disableInitializers();
}
```

### 3. Access Control

```solidity
// ✅ Multi-sig or Timelock for critical functions
modifier onlyTimelock() {
    require(msg.sender == timelock, "Only timelock");
    _;
}

function upgradeContract(address newImpl) external onlyTimelock {
    // Upgrade logic
}
```

### 4. Emergency Pause

```solidity
import "@openzeppelin/contracts-upgradeable/security/PausableUpgradeable.sol";

contract Factory is PausableUpgradeable {
    function createCollection(...) external payable whenNotPaused {
        // Logic
    }
    
    function pause() external onlyOwner {
        _pause();
    }
    
    function unpause() external onlyOwner {
        _unpause();
    }
}
```

### 5. Test Extensively

```typescript
// test/Factory.upgrade.test.ts
import { expect } from "chai";
import { ethers, upgrades } from "hardhat";

describe("Factory Upgrades", function () {
  it("Should preserve state after upgrade", async function () {
    const FactoryV1 = await ethers.getContractFactory("NFTFactoryV2");
    const factory = await upgrades.deployProxy(FactoryV1, [timelock.address]);
    
    // Deploy collection in V1
    await factory.createCollection(...);
    const collectionsBefore = await factory.getDeployedCollections();
    
    // Upgrade to V2
    const FactoryV2 = await ethers.getContractFactory("NFTFactoryV3");
    const upgraded = await upgrades.upgradeProxy(factory.address, FactoryV2);
    
    // Verify state preserved
    const collectionsAfter = await upgraded.getDeployedCollections();
    expect(collectionsAfter).to.deep.equal(collectionsBefore);
  });
});
```

---

## Migration Strategy

### From Current Contracts to Upgradeable Contracts

**Option 1: Side-by-side deployment**
1. Deploy new upgradeable contracts
2. Update frontend to use new addresses
3. Gradually migrate users
4. Deprecate old contracts

**Option 2: Factory pattern**
1. Keep current contracts for existing collections
2. New upgradeable factory for new collections
3. Dual support in frontend

**Option 3: Full migration**
1. Deploy upgradeable contracts
2. Snapshot all data from old contracts
3. Migrate critical state
4. Sunset old contracts

---

## Recommended Upgrade Path

### Phase 1: Add Events (No Deployment Needed)
✅ **Can be done now** - Improve existing contracts with better events

### Phase 2: Deploy Timelock
✅ Simple, low-risk deployment

### Phase 3: Deploy Upgradeable Factory V2
✅ Fresh start with upgrade capability

### Phase 4: Migrate Users
✅ Frontend supports both old and new

### Phase 5: Deprecate V1
✅ Full migration complete

---

## Frontend Integration

```typescript
// Listen to events in React
import { useContractEvent } from 'wagmi';

export function useCollectionEvents() {
  useContractEvent({
    address: FACTORY_ADDRESS,
    abi: FACTORY_ABI,
    eventName: 'CollectionDeployed',
    listener(logs) {
      logs.forEach((log) => {
        console.log('New collection deployed!', log.args);
        // Update UI, show notification, etc.
      });
    },
  });
}
```

---

## Resources

- [OpenZeppelin Upgrades](https://docs.openzeppelin.com/upgrades-plugins/1.x/)
- [UUPS Pattern](https://eips.ethereum.org/EIPS/eip-1822)
- [Diamond Standard](https://eips.ethereum.org/EIPS/eip-2535)
- [Timelock Best Practices](https://docs.openzeppelin.com/contracts/4.x/governance#timelock)

---

## Support

For questions or issues with contract upgrades, refer to:
- OpenZeppelin Defender for managed upgrades
- Hardhat upgrade plugin documentation
- Gravity Chain developer docs
