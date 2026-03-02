# 🔄 UPGRADE GUIDE

## How to Extend the AI Crypto Agent

This agent is designed to be simple and upgrade-friendly. You can add new features WITHOUT touching the core code!

---

## 📁 File Structure

```
ai_crypto_agent/
├── ai_crypto_agent_v2.py    # Main agent (don't modify unless necessary)
├── knowledge_base.py         # ⭐ EDIT THIS to add commands
├── plugin_template.py        # Template for creating plugins
├── chat.py                   # Interactive CLI
├── .env                      # Your configuration
└── plugins/                  # Your custom plugins go here
    ├── my_plugin.py
    └── another_plugin.py
```

---

## 🎯 3 Ways to Add Features

### Method 1: Edit Knowledge Base (Easiest)
**Use for**: Adding new AI commands, changing prompts, adjusting limits

**Edit**: `knowledge_base.py`

#### Example: Add Token Swap Command

1. Open `knowledge_base.py`

2. Add to `SYSTEM_PROMPT`:
```python
SYSTEM_PROMPT = """...
- swap_tokens: Swap tokens on Uniswap
..."""
```

3. Add to `COMMAND_EXAMPLES`:
```python
COMMAND_EXAMPLES = [
    # ... existing examples
    "Swap 100 USDC for ETH",
    "Exchange 1 ETH for USDT",
]
```

4. Implement function in `ai_crypto_agent_v2.py`:
```python
def swap_tokens(self, from_token, to_token, amount):
    # Your swap logic here
    pass
```

5. Add to `execute_command()`:
```python
elif action == "swap_tokens":
    result = self.swap_tokens(...)
    return result
```

### Method 2: Create Plugin (Modular)
**Use for**: Complex features, reusable components

**Steps**:

1. Copy template:
```bash
cp plugin_template.py plugins/uniswap_plugin.py
```

2. Modify the plugin:
```python
class UniswapPlugin:
    def __init__(self, agent):
        self.agent = agent
        self.w3 = agent.w3
        self.name = "uniswap"
    
    def get_commands(self):
        return {
            "swap_tokens": {
                "description": "Swap tokens on Uniswap",
                "parameters": ["from_token", "to_token", "amount"]
            }
        }
    
    def can_handle(self, action):
        return action == "swap_tokens"
    
    def execute(self, action, params):
        # Your swap logic
        pass
```

3. Load plugin in `ai_crypto_agent_v2.py`:
```python
from plugins.uniswap_plugin import UniswapPlugin

# In __init__:
self.plugins = [
    UniswapPlugin(self)
]

# In execute_command:
for plugin in self.plugins:
    if plugin.can_handle(action):
        return plugin.execute(action, parsed)
```

### Method 3: Fork & Modify Core (Advanced)
**Use for**: Major architectural changes

Just modify `ai_crypto_agent_v2.py` directly, but try Methods 1 or 2 first!

---

## 🚀 Quick Upgrade Recipes

### Add Support for New Network

Edit `knowledge_base.py`:
```python
NETWORKS = {
    # ... existing networks
    "base": {
        "name": "Base",
        "chain_id": 8453,
        "explorer": "https://basescan.org",
    }
}
```

Update RPC in `.env`:
```
RPC_URL=https://mainnet.base.org
```

### Add Common Token Shortcuts

Edit `knowledge_base.py`:
```python
MAINNET_TOKENS = {
    # ... existing tokens
    "PEPE": "0x6982508145454Ce325dDbE47a25d4ec3d2311933",
    "SHIB": "0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE",
}
```

Now users can say: "Send 1000 PEPE to 0x..."

### Change Gas Settings

Edit `knowledge_base.py`:
```python
GAS_PRICE_MULTIPLIER = 1.5  # 50% faster transactions

SAFETY_LIMITS = {
    "max_eth_per_transaction": 5.0,  # Lower limit
    "require_confirmation_above_eth": 0.5,  # Confirm smaller amounts
}
```

### Use Different AI Model

Edit `knowledge_base.py`:
```python
OLLAMA_CONFIG = {
    "model": "llama3.1",  # or "mistral", "gemma2", etc.
}

# Or for Groq:
GROQ_CONFIG = {
    "model": "mixtral-8x7b-32768",  # More powerful
}
```

### Enable/Disable Features

Edit `knowledge_base.py`:
```python
FEATURES = {
    "enable_gas_estimation": True,
    "enable_token_balance": True,
    "enable_transaction_status": True,
    "show_detailed_logs": False,  # Cleaner output
    "confirm_before_send": True,  # Extra safety
}
```

---

## 📦 Real Plugin Examples

### NFT Plugin

Create `plugins/nft_plugin.py`:
```python
class NFTPlugin:
    def get_commands(self):
        return {
            "mint_nft": {...},
            "transfer_nft": {...},
            "check_nft_balance": {...}
        }
    
    def execute(self, action, params):
        if action == "mint_nft":
            return self.mint_nft(params)
        # ... more actions
```

### DeFi Plugin

Create `plugins/defi_plugin.py`:
```python
class DeFiPlugin:
    def get_commands(self):
        return {
            "stake_tokens": {...},
            "unstake_tokens": {...},
            "claim_rewards": {...}
        }
```

### Analytics Plugin

Create `plugins/analytics_plugin.py`:
```python
class AnalyticsPlugin:
    def get_commands(self):
        return {
            "get_portfolio": {...},
            "get_transaction_history": {...},
            "get_profit_loss": {...}
        }
```

---

## 🔒 Safety Tips

1. **Always test on testnet first**
   - Change RPC_URL to Sepolia
   - Get free test ETH from faucet

2. **Use safety limits**
   ```python
   SAFETY_LIMITS = {
       "max_eth_per_transaction": 1.0,  # Start small
       "require_confirmation_above_eth": 0.1,
   }
   ```

3. **Enable confirmations for large amounts**
   ```python
   FEATURES = {
       "confirm_before_send": True,
   }
   ```

---

## 📝 Version Tracking

When you make changes, update in `knowledge_base.py`:

```python
VERSION = "1.1.0"

UPGRADE_LOG = """
Version 1.1.0:
- Added Uniswap swap functionality
- Added NFT transfer support
- Improved gas estimation

Version 1.0.0:
- Initial release
"""
```

---

## 🐛 Debugging

### Enable Detailed Logs
```python
FEATURES = {
    "show_detailed_logs": True,
}
```

### Test Individual Functions
```python
agent = AICryptoAgent(rpc_url=RPC_URL)

# Test specific feature
result = agent.get_token_balance(
    "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"  # USDC
)
print(result)
```

---

## 🎓 Learning Path

1. **Beginner**: Edit `knowledge_base.py` to change prompts and limits
2. **Intermediate**: Add new functions to `ai_crypto_agent_v2.py`
3. **Advanced**: Create plugins for modular features
4. **Expert**: Fork and create your own architecture

---

## 🆘 Need Help?

**Common issues**:
- AI not understanding: Improve examples in `COMMAND_EXAMPLES`
- New feature not working: Check `SYSTEM_PROMPT` includes it
- Gas too high: Adjust `GAS_PRICE_MULTIPLIER`

**Resources**:
- Web3.py docs: https://web3py.readthedocs.io
- Ollama models: https://ollama.ai/library
- Ethereum docs: https://ethereum.org/developers

---

Remember: **The knowledge_base.py file is your friend!** 
90% of upgrades can be done by just editing that one file.
