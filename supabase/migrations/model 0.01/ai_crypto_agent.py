"""
AI Crypto Agent - Handles English commands for ERC-20 transactions
Uses free LLM (Ollama or Groq) + web3.py for Ethereum interactions
"""

import json
import os
import requests
from web3 import Web3
from eth_account import Account
from dotenv import load_dotenv

load_dotenv()

class AICryptoAgent:
    def __init__(self, rpc_url, llm_provider="ollama"):
        """
        Initialize the AI Crypto Agent
        
        Args:
            rpc_url: Ethereum RPC endpoint (e.g., Infura, Alchemy, or local node)
            llm_provider: "ollama" (local, free) or "groq" (API, free tier)
        """
        self.w3 = Web3(Web3.HTTPProvider(rpc_url))
        self.llm_provider = llm_provider
        
        # Groq API setup (if using Groq)
        self.groq_api_key = os.getenv("GROQ_API_KEY", "")
        
        print(f"✓ Connected to Ethereum: {self.w3.is_connected()}")
        
    def create_burner_wallet(self):
        """Create a new temporary wallet"""
        account = Account.create()
        return {
            "address": account.address,
            "private_key": account.key.hex()
        }
    
    def get_balance(self, address):
        """Get ETH balance of an address"""
        balance_wei = self.w3.eth.get_balance(address)
        balance_eth = self.w3.from_wei(balance_wei, 'ether')
        return float(balance_eth)
    
    def send_eth(self, from_private_key, to_address, amount_eth):
        """Send ETH from one address to another"""
        account = Account.from_key(from_private_key)
        from_address = account.address
        
        # Get current gas price
        gas_price = self.w3.eth.gas_price
        
        # Build transaction
        transaction = {
            'nonce': self.w3.eth.get_transaction_count(from_address),
            'to': to_address,
            'value': self.w3.to_wei(amount_eth, 'ether'),
            'gas': 21000,
            'gasPrice': gas_price,
            'chainId': self.w3.eth.chain_id
        }
        
        # Sign and send
        signed_txn = self.w3.eth.account.sign_transaction(transaction, from_private_key)
        tx_hash = self.w3.eth.send_raw_transaction(signed_txn.rawTransaction)
        
        return tx_hash.hex()
    
    def send_erc20(self, from_private_key, token_address, to_address, amount):
        """Send ERC-20 tokens"""
        account = Account.from_key(from_private_key)
        from_address = account.address
        
        # ERC-20 ABI (minimal - just transfer function)
        erc20_abi = [
            {
                "constant": False,
                "inputs": [
                    {"name": "_to", "type": "address"},
                    {"name": "_value", "type": "uint256"}
                ],
                "name": "transfer",
                "outputs": [{"name": "", "type": "bool"}],
                "type": "function"
            },
            {
                "constant": True,
                "inputs": [],
                "name": "decimals",
                "outputs": [{"name": "", "type": "uint8"}],
                "type": "function"
            }
        ]
        
        # Create contract instance
        token_contract = self.w3.eth.contract(
            address=Web3.to_checksum_address(token_address),
            abi=erc20_abi
        )
        
        # Get token decimals
        decimals = token_contract.functions.decimals().call()
        amount_in_units = int(amount * (10 ** decimals))
        
        # Build transaction
        transaction = token_contract.functions.transfer(
            Web3.to_checksum_address(to_address),
            amount_in_units
        ).build_transaction({
            'from': from_address,
            'nonce': self.w3.eth.get_transaction_count(from_address),
            'gas': 100000,
            'gasPrice': self.w3.eth.gas_price,
            'chainId': self.w3.eth.chain_id
        })
        
        # Sign and send
        signed_txn = self.w3.eth.account.sign_transaction(transaction, from_private_key)
        tx_hash = self.w3.eth.send_raw_transaction(signed_txn.rawTransaction)
        
        return tx_hash.hex()
    
    def parse_command_with_ollama(self, user_command):
        """Use Ollama (local) to parse user intent"""
        prompt = f"""You are a blockchain transaction parser. Extract the intent and parameters from user commands.

User command: "{user_command}"

Respond ONLY with valid JSON in this format:
{{
    "action": "send_eth" | "send_erc20" | "create_wallet" | "check_balance",
    "to_address": "0x...",
    "amount": 1.5,
    "token_address": "0x..." (only for ERC-20)
}}

If the command is unclear, set action to "unknown".
JSON:"""

        try:
            response = requests.post(
                "http://localhost:11434/api/generate",
                json={
                    "model": "llama3.2",  # or "mistral", "phi3", etc.
                    "prompt": prompt,
                    "stream": False
                },
                timeout=30
            )
            
            result = response.json()
            llm_output = result.get("response", "")
            
            # Extract JSON from response
            json_start = llm_output.find('{')
            json_end = llm_output.rfind('}') + 1
            
            if json_start != -1 and json_end > json_start:
                json_str = llm_output[json_start:json_end]
                return json.loads(json_str)
            
            return {"action": "unknown"}
            
        except Exception as e:
            print(f"Error with Ollama: {e}")
            return {"action": "unknown"}
    
    def parse_command_with_groq(self, user_command):
        """Use Groq API (free tier) to parse user intent"""
        if not self.groq_api_key:
            print("⚠ GROQ_API_KEY not set. Get one free at https://console.groq.com")
            return {"action": "unknown"}
        
        prompt = f"""You are a blockchain transaction parser. Extract the intent and parameters from user commands.

User command: "{user_command}"

Respond ONLY with valid JSON in this format:
{{
    "action": "send_eth" | "send_erc20" | "create_wallet" | "check_balance",
    "to_address": "0x...",
    "amount": 1.5,
    "token_address": "0x..." (only for ERC-20)
}}

If the command is unclear, set action to "unknown".
JSON:"""

        try:
            response = requests.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {self.groq_api_key}",
                    "Content-Type": "application/json"
                },
                json={
                    "model": "llama-3.1-8b-instant",
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.1
                },
                timeout=30
            )
            
            result = response.json()
            llm_output = result["choices"][0]["message"]["content"]
            
            # Extract JSON from response
            json_start = llm_output.find('{')
            json_end = llm_output.rfind('}') + 1
            
            if json_start != -1 and json_end > json_start:
                json_str = llm_output[json_start:json_end]
                return json.loads(json_str)
            
            return {"action": "unknown"}
            
        except Exception as e:
            print(f"Error with Groq: {e}")
            return {"action": "unknown"}
    
    def parse_command(self, user_command):
        """Parse user command using selected LLM provider"""
        if self.llm_provider == "groq":
            return self.parse_command_with_groq(user_command)
        else:
            return self.parse_command_with_ollama(user_command)
    
    def execute_command(self, user_command, wallet_private_key=None):
        """
        Main function: Parse English command and execute blockchain action
        
        Args:
            user_command: Natural language instruction
            wallet_private_key: Private key for transactions (optional, needed for sends)
        """
        print(f"\n📝 Command: {user_command}")
        print("🤖 AI parsing...")
        
        parsed = self.parse_command(user_command)
        print(f"✓ Understood: {json.dumps(parsed, indent=2)}")
        
        action = parsed.get("action")
        
        try:
            if action == "create_wallet":
                wallet = self.create_burner_wallet()
                print(f"\n✓ Created burner wallet!")
                print(f"  Address: {wallet['address']}")
                print(f"  Private Key: {wallet['private_key']}")
                print(f"  ⚠ SAVE THIS - it's not stored anywhere!")
                return wallet
            
            elif action == "check_balance":
                address = parsed.get("to_address")
                if not address:
                    print("❌ No address provided")
                    return None
                
                balance = self.get_balance(address)
                print(f"\n✓ Balance of {address}: {balance} ETH")
                return balance
            
            elif action == "send_eth":
                if not wallet_private_key:
                    print("❌ Need private key to send ETH")
                    return None
                
                to_address = parsed.get("to_address")
                amount = parsed.get("amount", 0)
                
                tx_hash = self.send_eth(wallet_private_key, to_address, amount)
                print(f"\n✓ ETH sent!")
                print(f"  Transaction: {tx_hash}")
                return tx_hash
            
            elif action == "send_erc20":
                if not wallet_private_key:
                    print("❌ Need private key to send tokens")
                    return None
                
                to_address = parsed.get("to_address")
                token_address = parsed.get("token_address")
                amount = parsed.get("amount", 0)
                
                if not token_address:
                    print("❌ Token address not specified")
                    return None
                
                tx_hash = self.send_erc20(wallet_private_key, token_address, to_address, amount)
                print(f"\n✓ ERC-20 tokens sent!")
                print(f"  Transaction: {tx_hash}")
                return tx_hash
            
            else:
                print("❌ Could not understand command. Try being more specific!")
                return None
                
        except Exception as e:
            print(f"❌ Error executing: {e}")
            return None


# Example usage
if __name__ == "__main__":
    # Setup - Choose your RPC endpoint
    # For testnet (FREE): Use Sepolia with Infura/Alchemy free tier
    # Example: "https://sepolia.infura.io/v3/YOUR_PROJECT_ID"
    
    RPC_URL = os.getenv("RPC_URL", "https://sepolia.infura.io/v3/YOUR_PROJECT_ID")
    
    # Choose LLM: "ollama" (local, free) or "groq" (API, free tier)
    agent = AICryptoAgent(rpc_url=RPC_URL, llm_provider="ollama")
    
    print("\n" + "="*60)
    print("AI CRYPTO AGENT - Ready!")
    print("="*60)
    
    # Example 1: Create a burner wallet
    print("\n--- Example 1: Create Wallet ---")
    agent.execute_command("Create a new burner wallet for me")
    
    # Example 2: Check balance
    print("\n--- Example 2: Check Balance ---")
    agent.execute_command("What's the balance of 0x742d35Cc6634C0532925a3b844Bc454e4438f44e")
    
    # Example 3: Send ETH (requires private key)
    # print("\n--- Example 3: Send ETH ---")
    # MY_PRIVATE_KEY = "0x..."  # Your private key here
    # agent.execute_command(
    #     "Send 0.001 ETH to 0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    #     wallet_private_key=MY_PRIVATE_KEY
    # )
    
    # Example 4: Send ERC-20 tokens
    # print("\n--- Example 4: Send ERC-20 ---")
    # agent.execute_command(
    #     "Transfer 10 USDC tokens at 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 to 0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    #     wallet_private_key=MY_PRIVATE_KEY
    # )
    
    print("\n" + "="*60)
    print("Done! To use with real transactions:")
    print("1. Get a free RPC from Infura or Alchemy")
    print("2. Set RPC_URL in .env file")
    print("3. Install Ollama (ollama.ai) OR get Groq API key")
    print("4. Uncomment examples above and add your private key")
    print("="*60)
