# AI Crypto Agent 🤖⛓️

**A free, modular AI agent that understands English and executes Ethereum transactions**

Version 2.0 - Now with plugins, enhanced features, and easy upgrades!

---

## ✨ What's New in v2.0

🔌 **Plugin System** - Add features without modifying core code  
📚 **Knowledge Base** - Separate config file for easy customization  
🎯 **New Features** - Token balance, gas tracking, transaction status  
🛡️ **Safety Limits** - Prevent accidental large transactions  
⚡ **Better Performance** - Optimized gas estimation  
🎨 **Enhanced UX** - Better CLI with shortcuts and help  

---

## 🚀 Features

### Core Features
- ✅ Natural language understanding (talk normally!)
- ✅ Create burner wallets instantly
- ✅ Send ETH to any address
- ✅ Send ERC-20 tokens (USDC, USDT, etc.)
- ✅ Check ETH balances
- ✅ **NEW**: Check token balances
- ✅ **NEW**: Real-time gas price tracking
- ✅ **NEW**: Transaction status checking
- ✅ **NEW**: Gas cost estimation
- ✅ 100% FREE (uses free tools and APIs)

### Developer Features
- 🔌 Plugin system for extensions
- 📝 Modular knowledge base
- 🛡️ Built-in safety limits
- 🔧 Easy configuration
- 📊 Detailed logging options
- 🎯 Multiple network support

---

## 📦 Quick Start

### 1. Install (1 minute)
```bash
pip install web3 python-dotenv requests eth-account
```

### 2. Choose FREE AI (2 minutes)

**Option A: Ollama (Recommended - Runs locally)**
```bash
# Download from https://ollama.ai
ollama pull llama3.2
ollama serve
```

**Option B: Groq (Cloud-based)**
```bash
# Get free API key from https://console.groq.com
# Add to .env file
```

### 3. Get FREE Ethereum RPC (2 minutes)
- Go to https://infura.io or https://alchemy.com
- Sign up (free)
- Create project on Sepolia testnet
- Copy your RPC URL

### 4. Configure
```bash
cp .env.example .env
# Edit .env with your settings
```

### 5. Run!
```bash
# Use enhanced v2 with all features
python chat_v2.py

# Or use basic v1
python chat.py
```

---

## 💬 Example Commands

```
You: Create a burner wallet
🤖 ✓ Created burner wallet!
    Address: 0x1234...
    Private Key: 0xabcd...

You: Check balance of 0x742d35Cc6634C0532925a3b844Bc454e4438f44e
🤖 ✓ Balance: 0.05 ETH

You: What's the gas price?
🤖 ✓ Current gas price: 25.3 Gwei

You: Check USDC balance of 0x123... at 0xA0b...
🤖 ✓ Token balance: 150.50 USDC

You: Send 0.001 ETH to 0x5678...
🤖 ✓ ETH sent! Transaction: 0xdef...

You: Check that transaction
🤖 ✓ Transaction status: Success
```

---

## 🗂️ File Structure

```
ai_crypto_agent/
├── ai_crypto_agent.py       # v1 - Basic functionality
├── ai_crypto_agent_v2.py    # v2 - Enhanced with all features
├── knowledge_base.py        # ⭐ Edit this to customize!
├── plugin_template.py       # Template for creating plugins
├── chat.py                  # Basic CLI
├── chat_v2.py              # Enhanced CLI with shortcuts
├── .env                     # Your configuration
├── requirements.txt         # Python dependencies
├── README.md               # This file
├── UPGRADE_GUIDE.md        # How to extend features
└── QUICKSTART.md           # 5-minute setup guide
```

---

## 🎓 Which Version Should I Use?

### Use v1 (`ai_crypto_agent.py`) if:
- You want simplicity
- You only need basic ETH/token transfers
- You're just learning blockchain

### Use v2 (`ai_crypto_agent_v2.py`) if:
- You want all features
- You plan to extend/customize
- You need gas tracking and transaction monitoring
- You want to build plugins

**Recommendation**: Start with v1 to learn, upgrade to v2 when ready!

---

## 🔧 Customization

### Easy Way: Edit Knowledge Base
Open `knowledge_base.py` and modify:

```python
# Change AI model
OLLAMA_CONFIG = {
    "model": "llama3.1",  # or "mistral", "phi3"
}

# Add common tokens
MAINNET_TOKENS = {
    "USDC": "0xA0b...",
    "PEPE": "0x6982...",  # Your favorite tokens
}

# Adjust safety limits
SAFETY_LIMITS = {
    "max_eth_per_transaction": 5.0,
}

# Enable/disable features
FEATURES = {
    "confirm_before_send": True,  # Extra safety
    "show_detailed_logs": False,  # Cleaner output
}
```

### Advanced: Create Plugins
See `plugin_template.py` and `UPGRADE_GUIDE.md` for details!

---

## 🛡️ Safety Features

- ✅ Transaction amount limits
- ✅ Confirmation for large amounts
- ✅ Testnet support for safe testing
- ✅ Read-only mode (no private key needed)
- ✅ Address validation
- ✅ Gas estimation before sending

**Always test on Sepolia testnet first!**

---

## 🌐 Supported Networks

Just change RPC_URL in `.env`:

- **Ethereum Mainnet** - Production
- **Sepolia** - Testnet (FREE, recommended for testing)
- **Polygon** - Lower fees
- **Arbitrum** - L2 scaling
- **Base** - Coinbase L2
- Any EVM-compatible chain!

---

## 💰 Cost Breakdown

| Component | Cost |
|-----------|------|
| Ollama (local LLM) | $0 |
| Groq API | $0 (free tier) |
| Infura/Alchemy RPC | $0 (free tier) |
| Sepolia testnet | $0 (test ETH free) |
| **Total** | **$0** |

Real transactions cost only gas fees (~$0.50-$5 on Ethereum mainnet)

---

## 📚 Documentation

- `QUICKSTART.md` - Get running in 5 minutes
- `UPGRADE_GUIDE.md` - Add new features easily
- `plugin_template.py` - Create custom plugins
- `knowledge_base.py` - All configurations in one place

---

## 🔍 Troubleshooting

**"Ollama connection failed"**
```bash
ollama serve
ollama pull llama3.2
```

**"RPC connection failed"**
- Check RPC_URL in `.env`
- Verify API key is correct
- Try different provider

**"AI doesn't understand"**
- Add examples to `knowledge_base.py`
- Try being more specific
- Check if Ollama/Groq is working

**"Transaction failed"**
- Check you have enough ETH for gas
- Verify you're on the right network
- Test on Sepolia first

---

## 🎯 Use Cases

### Personal Finance
- Quick crypto transfers
- Balance checking
- Portfolio monitoring

### Development
- Test smart contracts
- Automate deployments
- Batch operations

### Trading
- Quick token swaps (with plugin)
- Gas price monitoring
- Transaction tracking

### Learning
- Understand blockchain
- Practice with testnet
- Build your own features

---

## 🚧 Roadmap

- [ ] Uniswap integration plugin
- [ ] NFT support plugin
- [ ] Multi-wallet management
- [ ] Transaction scheduling
- [ ] Portfolio analytics
- [ ] Mobile app support

**Want to contribute?** Fork and extend with plugins!

---

## 📖 Learning Resources

- Web3.py: https://web3py.readthedocs.io
- Ethereum: https://ethereum.org/developers
- Ollama: https://ollama.ai/docs
- Solidity: https://docs.soliditylang.org

---

## 🤝 Contributing

We welcome contributions!

1. Fork the repository
2. Create a plugin or feature
3. Test thoroughly on testnet
4. Share back with the community

---

## ⚖️ License

MIT - Free to use and modify

---

## ⚠️ Disclaimer

This is experimental software. Use at your own risk:

- Always test on testnet first
- Never share private keys
- Start with small amounts
- Understand what you're doing
- This is not financial advice

**By using this software, you agree to take full responsibility for your actions.**

---

## 🌟 Star This Project

If this helped you, consider:
- ⭐ Starring the repo
- 🐛 Reporting bugs
- 💡 Suggesting features
- 🔌 Creating plugins
- 📖 Improving docs

---

**Built with ❤️ for the crypto community**

*Free tools. Free AI. Free blockchain access. No excuses!*
