// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title IChainlinkPriceFeed
 * @notice Minimal interface for Chainlink aggregator V3
 */
interface IChainlinkPriceFeed {
    function latestRoundData() external view returns (
        uint80 roundId,
        int256 answer,
        uint256 startedAt,
        uint256 updatedAt,
        uint80 answeredInRound
    );
    function decimals() external view returns (uint8);
}

/**
 * @title LumioPaymentManager
 * @notice Shared payment infrastructure for LUMIO Base contracts.
 *         Manages accepted tokens, Chainlink price feeds, and payment utilities.
 *         All LUMIO Base contracts reference this for consistent multi-token support.
 *
 * @dev Supported tokens on Base:
 *      - ETH (native, address(0))
 *      - USDC (0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913, 6 decimals)
 *      - WETH (0x4200000000000000000000000000000000000006, 18 decimals)
 *
 * @custom:security-contact security@lumio.markets
 */
contract LumioPaymentManager is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ============ Constants ============

    /// @notice Maximum price feed staleness (2 hours)
    uint256 public constant MAX_PRICE_STALENESS = 2 hours;

    /// @notice Price precision (8 decimals, matching Chainlink)
    uint256 public constant PRICE_PRECISION = 1e8;

    // ============ Structs ============

    struct TokenConfig {
        bool accepted;          // Whether this token is accepted for payments
        uint8 decimals;         // Token decimals
        address priceFeed;      // Chainlink price feed (token/USD)
        string symbol;          // Human-readable symbol
    }

    // ============ State Variables ============

    /// @notice Accepted payment tokens (address(0) = native ETH)
    mapping(address => TokenConfig) public paymentTokens;

    /// @notice List of all accepted token addresses (for enumeration)
    address[] public acceptedTokenList;

    /// @notice ETH/USD price feed (always needed as base reference)
    address public ethUsdPriceFeed;

    // ============ Events ============

    event PaymentTokenAdded(address indexed token, string symbol, uint8 decimals, address priceFeed);
    event PaymentTokenRemoved(address indexed token);
    event PriceFeedUpdated(address indexed token, address indexed oldFeed, address indexed newFeed);
    event EthPriceFeedUpdated(address indexed oldFeed, address indexed newFeed);

    // ============ Custom Errors ============

    error TokenNotAccepted(address token);
    error TokenAlreadyAccepted(address token);
    error InvalidPriceFeed();
    error StalePriceFeed(uint256 updatedAt, uint256 maxAge);
    error InvalidPrice();
    error ZeroAddress();
    error InsufficientPayment(uint256 required, uint256 provided);
    error TransferFailed();

    // ============ Constructor ============

    /**
     * @param _ethUsdFeed Chainlink ETH/USD price feed on Base
     *        Base Mainnet: 0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70
     */
    constructor(address _ethUsdFeed) Ownable(msg.sender) {
        if (_ethUsdFeed == address(0)) revert ZeroAddress();
        ethUsdPriceFeed = _ethUsdFeed;

        // Register native ETH as accepted payment
        paymentTokens[address(0)] = TokenConfig({
            accepted: true,
            decimals: 18,
            priceFeed: _ethUsdFeed,
            symbol: "ETH"
        });
        acceptedTokenList.push(address(0));
        emit PaymentTokenAdded(address(0), "ETH", 18, _ethUsdFeed);
    }

    // ============ Admin Functions ============

    /// @notice Add a new accepted payment token
    /// @param _token ERC20 token address
    /// @param _symbol Human-readable symbol
    /// @param _decimals Token decimals
    /// @param _priceFeed Chainlink price feed address (token/USD)
    function addPaymentToken(
        address _token,
        string calldata _symbol,
        uint8 _decimals,
        address _priceFeed
    ) external onlyOwner {
        if (_token == address(0)) revert ZeroAddress();
        if (paymentTokens[_token].accepted) revert TokenAlreadyAccepted(_token);
        if (_priceFeed == address(0)) revert InvalidPriceFeed();

        // Validate price feed works
        _getPrice(_priceFeed);

        paymentTokens[_token] = TokenConfig({
            accepted: true,
            decimals: _decimals,
            priceFeed: _priceFeed,
            symbol: _symbol
        });
        acceptedTokenList.push(_token);

        emit PaymentTokenAdded(_token, _symbol, _decimals, _priceFeed);
    }

    /// @notice Remove an accepted payment token
    /// @param _token ERC20 token address (cannot remove native ETH)
    function removePaymentToken(address _token) external onlyOwner {
        if (_token == address(0)) revert ZeroAddress(); // Cannot remove native ETH
        if (!paymentTokens[_token].accepted) revert TokenNotAccepted(_token);

        paymentTokens[_token].accepted = false;

        // Remove from list (swap and pop)
        for (uint256 i = 0; i < acceptedTokenList.length; i++) {
            if (acceptedTokenList[i] == _token) {
                acceptedTokenList[i] = acceptedTokenList[acceptedTokenList.length - 1];
                acceptedTokenList.pop();
                break;
            }
        }

        emit PaymentTokenRemoved(_token);
    }

    /// @notice Update price feed for a token
    function updatePriceFeed(address _token, address _newFeed) external onlyOwner {
        if (_newFeed == address(0)) revert InvalidPriceFeed();
        
        // Validate feed works
        _getPrice(_newFeed);

        address oldFeed = paymentTokens[_token].priceFeed;
        paymentTokens[_token].priceFeed = _newFeed;

        if (_token == address(0)) {
            ethUsdPriceFeed = _newFeed;
            emit EthPriceFeedUpdated(oldFeed, _newFeed);
        }

        emit PriceFeedUpdated(_token, oldFeed, _newFeed);
    }

    // ============ Price Functions ============

    /// @notice Get the USD price of a token (8 decimals)
    /// @param _token Token address (address(0) for ETH)
    /// @return price USD price with 8 decimals
    function getTokenPriceUSD(address _token) external view returns (uint256 price) {
        if (!paymentTokens[_token].accepted) revert TokenNotAccepted(_token);
        return _getPrice(paymentTokens[_token].priceFeed);
    }

    /// @notice Convert a USD amount to token amount
    /// @param _token Payment token address
    /// @param _usdAmount Amount in USD (8 decimals, e.g., 100e8 = $100)
    /// @return tokenAmount Amount of tokens needed
    function usdToToken(address _token, uint256 _usdAmount) external view returns (uint256 tokenAmount) {
        if (!paymentTokens[_token].accepted) revert TokenNotAccepted(_token);

        uint256 tokenPrice = _getPrice(paymentTokens[_token].priceFeed);
        uint8 tokenDecimals = paymentTokens[_token].decimals;

        // tokenAmount = (usdAmount * 10^tokenDecimals) / tokenPrice
        // Both usdAmount and tokenPrice have 8 decimals (Chainlink), so they cancel out
        tokenAmount = (_usdAmount * (10 ** tokenDecimals)) / tokenPrice;
    }

    /// @notice Convert a token amount to USD
    /// @param _token Payment token address
    /// @param _tokenAmount Amount of tokens
    /// @return usdAmount Amount in USD (8 decimals)
    function tokenToUsd(address _token, uint256 _tokenAmount) external view returns (uint256 usdAmount) {
        if (!paymentTokens[_token].accepted) revert TokenNotAccepted(_token);

        uint256 tokenPrice = _getPrice(paymentTokens[_token].priceFeed);
        uint8 tokenDecimals = paymentTokens[_token].decimals;

        // usdAmount = (tokenAmount * tokenPrice) / 10^tokenDecimals
        usdAmount = (_tokenAmount * tokenPrice) / (10 ** tokenDecimals);
    }

    /// @notice Get equivalent amount of tokenB for a given amount of tokenA
    /// @param _tokenA Source token
    /// @param _amountA Amount of tokenA
    /// @param _tokenB Target token
    /// @return amountB Equivalent amount of tokenB
    function convertTokens(
        address _tokenA,
        uint256 _amountA,
        address _tokenB
    ) external view returns (uint256 amountB) {
        if (!paymentTokens[_tokenA].accepted) revert TokenNotAccepted(_tokenA);
        if (!paymentTokens[_tokenB].accepted) revert TokenNotAccepted(_tokenB);

        uint256 priceA = _getPrice(paymentTokens[_tokenA].priceFeed);
        uint256 priceB = _getPrice(paymentTokens[_tokenB].priceFeed);
        uint8 decA = paymentTokens[_tokenA].decimals;
        uint8 decB = paymentTokens[_tokenB].decimals;

        // amountB = (amountA * priceA * 10^decB) / (priceB * 10^decA)
        amountB = (_amountA * priceA * (10 ** decB)) / (priceB * (10 ** decA));
    }

    // ============ View Functions ============

    /// @notice Check if a token is accepted for payment
    function isAcceptedToken(address _token) external view returns (bool) {
        return paymentTokens[_token].accepted;
    }

    /// @notice Get all accepted payment tokens
    function getAcceptedTokens() external view returns (address[] memory) {
        return acceptedTokenList;
    }

    /// @notice Get the number of accepted tokens
    function getAcceptedTokenCount() external view returns (uint256) {
        return acceptedTokenList.length;
    }

    /// @notice Get ETH/USD price (convenience function)
    function getEthPriceUSD() external view returns (uint256) {
        return _getPrice(ethUsdPriceFeed);
    }

    // ============ Internal Functions ============

    /// @notice Fetch latest price from Chainlink feed with staleness check
    function _getPrice(address _feed) internal view returns (uint256) {
        (
            /* uint80 roundId */,
            int256 answer,
            /* uint256 startedAt */,
            uint256 updatedAt,
            /* uint80 answeredInRound */
        ) = IChainlinkPriceFeed(_feed).latestRoundData();

        if (answer <= 0) revert InvalidPrice();

        // Check staleness
        if (block.timestamp - updatedAt > MAX_PRICE_STALENESS) {
            revert StalePriceFeed(updatedAt, MAX_PRICE_STALENESS);
        }

        return uint256(answer);
    }
}
