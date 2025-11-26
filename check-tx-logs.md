# Check Transaction Logs

Please check one of these buy transactions on Gravity Explorer:

**Block 111776272** or **Block 111776933**

Steps:
1. Go to https://explorer.gravity.xyz
2. Search for block number: `111776272`
3. Find the transaction with method `0x9979c009` (buyItem)
4. Click on the transaction
5. Go to "Logs" tab
6. Look for the event emitted
7. Copy the **topic[0]** (event signature hash)

The topic[0] should tell us the exact event signature being emitted.

For reference:
- Our current signature: `Bought(address indexed buyer, address indexed token, uint256 indexed tokenId, address seller, address payToken, uint256 totalPrice, uint256 quantity)`
- Old wrong signature: `Bought(address indexed buyer, address indexed seller, address indexed token, uint256 tokenId, address payToken, uint256 totalPrice, uint256 quantity)`

If the topic[0] doesn't match, we need to adjust the signature again.
