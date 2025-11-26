# Testing All Known Bought Event Signatures

Transaction: 0xe12201ad84933f337bd8d3844fd28829f8fac5eebf4dafa80e3d6de56d95af8f
Block: 111776272

## Known Signatures to Test:

1. **Current (our fix):**
   ```
   event Bought(address indexed buyer, address indexed token, uint256 indexed tokenId, address seller, address payToken, uint256 totalPrice, uint256 quantity)
   ```

2. **Original (wrong):**
   ```
   event Bought(address indexed buyer, address indexed seller, address indexed token, uint256 tokenId, address payToken, uint256 totalPrice, uint256 quantity)
   ```

3. **Alternate (from useOpenMarketListings):**
   ```
   event Bought(uint256 indexed listId, address indexed buyer, uint256 amount)
   ```

4. **Source code version:**
   ```
   event Bought(address indexed buyer, address indexed seller, address indexed token, uint256 tokenId, address payToken, uint256 totalPrice, uint256 quantity)
   ```

Let me check the transaction logs manually to see which parameters are actually indexed.
