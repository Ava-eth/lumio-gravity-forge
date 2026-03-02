"""
Knowledge Base Configuration
Simple file to customize AI behavior and add new commands
Edit this file to upgrade the agent without touching core code!
"""

# ============================================================================
# LLM CONFIGURATION
# ============================================================================

# Ollama Configuration
OLLAMA_CONFIG = {
    "endpoint": "http://localhost:11434/api/generate",
    "model": "llama3.2",  # Change to: "mistral", "phi3", "llama3.1", etc.
    "timeout": 30,
    "temperature": 0.1  # Lower = more consistent, Higher = more creative
}

# Groq Configuration
GROQ_CONFIG = {
    "endpoint": "https://api.groq.com/openai/v1/chat/completions",
    "model": "llama-3.1-8b-instant",  # or "mixtral-8x7b-32768"
    "timeout": 30,
    "temperature": 0.1
}

# ============================================================================
# COMMAND TEMPLATES (Add new commands here!)
# ============================================================================

# System prompt that teaches the AI what it can do
SYSTEM_PROMPT = """You are a blockchain transaction parser. Extract the intent and parameters from user commands.

AVAILABLE ACTIONS:
- create_wallet: Create a new burner wallet
- check_balance: Check ETH balance of an address
- check_token_balance: Check ERC-20 token balance
- send_eth: Send Ethereum to an address
- send_erc20: Send ERC-20 tokens to an address
- get_gas_price: Get current gas price
- check_transaction: Check transaction status

IMPORTANT:
- All addresses must start with "0x"
- Amounts are in standard units (ETH, USDC, not Wei)
- Token addresses are contract addresses"""

# The JSON format the AI should respond with
RESPONSE_FORMAT = """
Respond ONLY with valid JSON in this format:
{
    "action": "create_wallet" | "check_balance" | "check_token_balance" | "send_eth" | "send_erc20" | "get_gas_price" | "check_transaction",
    "to_address": "0x...",
    "amount": 1.5,
    "token_address": "0x..." (only for ERC-20),
    "tx_hash": "0x..." (only for check_transaction)
}

If the command is unclear, set action to "unknown".
"""

# ============================================================================
# COMMON TOKEN ADDRESSES (Add your frequently used tokens here!)
# ============================================================================

# Mainnet tokens
MAINNET_TOKENS = {
    "USDC": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    "USDT": "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    "DAI": "0x6B175474E89094C44Da98b954EedeAC495271d0F",
    "WETH": "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
    "LINK": "0x514910771AF9Ca656af840dff83E8264EcF986CA",
    "UNI": "0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984",
}

# Sepolia testnet tokens (add your test token addresses)
SEPOLIA_TOKENS = {
    "TEST_USDC": "0x...",  # Add your test token addresses here
    "TEST_DAI": "0x...",
}

# ============================================================================
# COMMAND EXAMPLES (Helps AI understand variations)
# ============================================================================

COMMAND_EXAMPLES = [
    # Create wallet examples
    "Create a wallet",
    "Make me a burner wallet",
    "Generate new address",
    "I need a temporary wallet",
    
    # Balance check examples
    "Check balance of 0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    "What's the balance of 0x123...",
    "How much ETH in 0xabc...",
    
    # Token balance examples
    "Check USDC balance of 0x123... at 0xA0b...",
    "How much USDT does 0xabc... have",
    
    # Send ETH examples
    "Send 0.5 ETH to 0x123...",
    "Transfer 1.5 ether to 0xabc...",
    
    # Send ERC-20 examples
    "Send 100 USDC at 0xA0b... to 0x123...",
    "Transfer 50 tokens at 0xdef... to 0xabc...",
    
    # Gas price examples
    "What's the current gas price",
    "How much is gas right now",
    
    # Transaction status examples
    "Check transaction 0x123abc...",
    "What's the status of tx 0xdef...",
]

# ============================================================================
# GAS SETTINGS
# ============================================================================

GAS_LIMITS = {
    "eth_transfer": 21000,
    "erc20_transfer": 100000,
    "erc20_approve": 50000,
}

# Gas price multiplier (1.0 = normal, 1.2 = 20% faster, 0.8 = cheaper)
GAS_PRICE_MULTIPLIER = 1.0

# ============================================================================
# NETWORK SETTINGS
# ============================================================================

NETWORKS = {
    "mainnet": {
        "name": "Ethereum Mainnet",
        "chain_id": 1,
        "explorer": "https://etherscan.io",
    },
    "sepolia": {
        "name": "Sepolia Testnet",
        "chain_id": 11155111,
        "explorer": "https://sepolia.etherscan.io",
    },
    "polygon": {
        "name": "Polygon",
        "chain_id": 137,
        "explorer": "https://polygonscan.com",
    },
    "arbitrum": {
        "name": "Arbitrum One",
        "chain_id": 42161,
        "explorer": "https://arbiscan.io",
    },
}

# ============================================================================
# FEATURE FLAGS (Turn features on/off)
# ============================================================================

FEATURES = {
    "enable_gas_estimation": True,
    "enable_token_balance": True,
    "enable_transaction_status": True,
    "show_detailed_logs": True,
    "auto_checksum_addresses": True,
    "confirm_before_send": False,  # Set to True for extra safety
}

# ============================================================================
# SAFETY LIMITS (Prevent accidents!)
# ============================================================================

SAFETY_LIMITS = {
    "max_eth_per_transaction": 10.0,  # Maximum ETH in single transaction
    "max_token_per_transaction": 1000000,  # Maximum tokens in single transaction
    "require_confirmation_above_eth": 1.0,  # Ask for confirmation above this amount
}

# ============================================================================
# ADD YOUR CUSTOM COMMANDS HERE!
# ============================================================================

# Example: Add a "swap" command
# CUSTOM_COMMANDS = {
#     "swap": {
#         "description": "Swap tokens on Uniswap",
#         "parameters": ["from_token", "to_token", "amount"],
#         "function": "swap_tokens"  # Function name to call
#     }
# }

CUSTOM_COMMANDS = {}

# ============================================================================
# UPGRADE NOTES
# ============================================================================

VERSION = "1.0.0"

UPGRADE_LOG = """
Version 1.0.0 (Initial Release):
- Basic ETH and ERC-20 transfers
- Wallet creation
- Balance checking
- Ollama and Groq support

To upgrade:
1. Add new actions to SYSTEM_PROMPT
2. Add examples to COMMAND_EXAMPLES
3. Add function in ai_crypto_agent.py
4. Update VERSION number
5. Add note to UPGRADE_LOG
"""
