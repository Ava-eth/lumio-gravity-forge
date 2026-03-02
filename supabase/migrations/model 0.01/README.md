# AI Crypto Agent 🤖⛓️

A free AI agent that understands English commands and executes Ethereum transactions (ETH & ERC-20 tokens).

## Features
- ✅ Understand natural language commands
- ✅ Create burner wallets
- ✅ Send ETH
- ✅ Send ERC-20 tokens
- ✅ Check balances
- ✅ 100% FREE (uses free tools and APIs)

## Setup (5 minutes)

### 1. Install Python Dependencies
```bash
pip install -r requirements.txt
```

### 2. Choose Your FREE LLM

**Option A: Ollama (Recommended - Runs locally)**
1. Download from: https://ollama.ai
2. Install and run: `ollama pull llama3.2`
3. Keep Ollama running in background

**Option B: Groq (Cloud API with free tier)**
1. Sign up at: https://console.groq.com
2. Get free API key
3. Add to `.env` file

### 3. Get FREE Ethereum RPC

**Option A: Infura**
1. Sign up at: https://infura.io
2. Create a project
3. Copy your Sepolia endpoint

**Option B: Alchemy**
1. Sign up at: https://alchemy.com
2. Create app on Sepolia testnet
3. Copy HTTP endpoint

### 4. Configure Environment
```bash
cp .env.example .env
# Edit .env with your settings
```

## Usage

### Basic Examples

```python
from ai_crypto_agent import AICryptoAgent

# Initialize
agent = AICryptoAgent(
    rpc_url="https://sepolia.infura.io/v3/YOUR_ID",
    llm_provider="ollama"  # or "groq"
)

# Create burner wallet
agent.execute_command("Create a new burner wallet")

# Check balance
agent.execute_command("What's the balance of 0x742d35Cc6634C0532925a3b844Bc454e4438f44e")

# Send ETH (need private key)
agent.execute_command(
    "Send 0.01 ETH to 0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    wallet_private_key="0xYOUR_PRIVATE_KEY"
)

# Send ERC-20 tokens
agent.execute_command(
    "Transfer 100 USDC at 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 to 0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    wallet_private_key="0xYOUR_PRIVATE_KEY"
)
```

### Natural Language Commands

The AI understands various phrasings:
- "Create a wallet"
- "Make me a burner address"
- "Check the balance of 0x..."
- "What's in wallet 0x..."
- "Send 0.5 ETH to 0x..."
- "Transfer 100 tokens to 0x..."

## Testing Safely

### Use Testnet First!
1. Connect to Sepolia testnet (free)
2. Get free test ETH from: https://sepoliafaucet.com
3. Test all commands with worthless test tokens
4. Only move to mainnet when confident

### Get Test Tokens
- Sepolia ETH: https://sepoliafaucet.com
- Test ERC-20: Deploy your own or use existing test tokens

## Cost Breakdown

| Component | Cost |
|-----------|------|
| Ollama (local LLM) | $0 |
| Groq API | $0 (free tier) |
| Infura/Alchemy RPC | $0 (free tier) |
| Sepolia testnet | $0 (test ETH is free) |
| **Total** | **$0** |

## Security Notes

⚠️ **NEVER share private keys**
⚠️ **Test on Sepolia first**
⚠️ **Keep private keys in .env (never commit to git)**
⚠️ **Burner wallets = temporary, don't store large amounts**

## Architecture

```
User Command (English)
    ↓
AI Parser (Ollama/Groq)
    ↓
Extract Intent & Parameters
    ↓
Web3.py Execution
    ↓
Ethereum Transaction
```

## Troubleshooting

**"Ollama connection failed"**
- Make sure Ollama is running: `ollama serve`
- Pull a model: `ollama pull llama3.2`

**"RPC connection failed"**
- Check your RPC URL in `.env`
- Verify API key is correct
- Try different RPC provider

**"Insufficient funds"**
- Get test ETH from Sepolia faucet
- Check you're on the right network

## Extending

Add more features:
- NFT transfers
- DEX swaps (via Uniswap)
- Contract interactions
- Multi-sig operations
- Transaction batching

## License

MIT - Free to use and modify

## Support

Having issues? Open an issue or check:
- Ollama docs: https://ollama.ai/docs
- Web3.py docs: https://web3py.readthedocs.io
- Ethereum docs: https://ethereum.org/developers
