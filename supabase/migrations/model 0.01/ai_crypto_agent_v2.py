"""
AI Crypto Agent v2.0 - Enhanced & Modular
Uses external knowledge_base.py for easy upgrades
"""

import json
import os
import requests
from web3 import Web3
from eth_account import Account
from dotenv import load_dotenv
from knowledge_base import (
    OLLAMA_CONFIG, GROQ_CONFIG, SYSTEM_PROMPT, RESPONSE_FORMAT,
    MAINNET_TOKENS, SEPOLIA_TOKENS, GAS_LIMITS, GAS_PRICE_MULTIPLIER,
    FEATURES, SAFETY_LIMITS, VERSION
)

load_dotenv()

class AICryptoAgent:
    def __init__(self, rpc_url, llm_provider="ollama"):
        """
        Initialize the AI Crypto Agent
        
        Args:
            rpc_url: Ethereum RPC endpoint
            llm_provider: "ollama" or "groq"
        """
        self.w3 = Web3(Web3.HTTPProvider(rpc_url))
        self.llm_provider = llm_provider
        self.groq_api_key = os.getenv("GROQ_API_KEY", "")
        
        print(f"🤖 AI Crypto Agent v{VERSION}")
        print(f"✓ Connected to Ethereum: {self.w3.is_connected()}")
        print(f"✓ Chain ID: {self.w3.eth.chain_id}")
        
    # ========================================================================
    # WALLET OPERATIONS
    # ========================================================================
    
    def create_burner_wallet(self):
        """Create a new temporary wallet"""
        account = Account.create()
        return {
            "address": account.address,
            "private_key": account.key.hex()
        }
    
    # ========================================================================
    # BALANCE OPERATIONS
    # ========================================================================
    
    def get_balance(self, address):
        """Get ETH balance of an address"""
        if FEATURES["auto_checksum_addresses"]:
            address = Web3.to_checksum_address(address)
        
        balance_wei = self.w3.eth.get_balance(address)
        balance_eth = self.w3.from_wei(balance_wei, 'ether')
        return float(balance_eth)
    
    def get_token_balance(self, address, token_address):
        """Get ERC-20 token balance"""
        if not FEATURES["enable_token_balance"]:
            print("⚠ Token balance feature is disabled")
            return None
        
        if FEATURES["auto_checksum_addresses"]:
            address = Web3.to_checksum_address(address)
            token_address = Web3.to_checksum_address(token_address)
        
        # Minimal ERC-20 ABI for balanceOf
        erc20_abi = [
            {
                "constant": True,
                "inputs": [{"name": "_owner", "type": "address"}],
                "name": "balanceOf",
                "outputs": [{"name": "balance", "type": "uint256"}],
                "type": "function"
            },
            {
                "constant": True,
                "inputs": [],
                "name": "decimals",
                "outputs": [{"name": "", "type": "uint8"}],
                "type": "function"
            },
            {
                "constant": True,
                "inputs": [],
                "name": "symbol",
                "outputs": [{"name": "", "type": "string"}],
                "type": "function"
            }
        ]
        
        token_contract = self.w3.eth.contract(address=token_address, abi=erc20_abi)
        
        balance_raw = token_contract.functions.balanceOf(address).call()
        decimals = token_contract.functions.decimals().call()
        symbol = token_contract.functions.symbol().call()
        
        balance = balance_raw / (10 ** decimals)
        
        return {
            "balance": balance,
            "symbol": symbol,
            "decimals": decimals,
            "raw_balance": balance_raw
        }
    
    # ========================================================================
    # GAS OPERATIONS
    # ========================================================================
    
    def get_gas_price(self):
        """Get current gas price"""
        if not FEATURES["enable_gas_estimation"]:
            print("⚠ Gas estimation feature is disabled")
            return None
        
        gas_price_wei = self.w3.eth.gas_price
        gas_price_gwei = self.w3.from_wei(gas_price_wei, 'gwei')
        
        # Apply multiplier
        adjusted_price = gas_price_gwei * GAS_PRICE_MULTIPLIER
        
        return {
            "gas_price_gwei": float(gas_price_gwei),
            "adjusted_gwei": float(adjusted_price),
            "multiplier": GAS_PRICE_MULTIPLIER
        }
    
    def estimate_transaction_cost(self, transaction_type="eth_transfer"):
        """Estimate transaction cost in ETH"""
        if not FEATURES["enable_gas_estimation"]:
            return None
        
        gas_limit = GAS_LIMITS.get(transaction_type, 21000)
        gas_price_wei = self.w3.eth.gas_price * GAS_PRICE_MULTIPLIER
        
        total_cost_wei = gas_limit * gas_price_wei
        total_cost_eth = self.w3.from_wei(total_cost_wei, 'ether')
        
        return {
            "gas_limit": gas_limit,
            "gas_price_gwei": self.w3.from_wei(gas_price_wei, 'gwei'),
            "total_cost_eth": float(total_cost_eth)
        }
    
    # ========================================================================
    # TRANSACTION OPERATIONS
    # ========================================================================
    
    def check_transaction_status(self, tx_hash):
        """Check the status of a transaction"""
        if not FEATURES["enable_transaction_status"]:
            print("⚠ Transaction status feature is disabled")
            return None
        
        try:
            # Get transaction receipt
            receipt = self.w3.eth.get_transaction_receipt(tx_hash)
            
            status = "success" if receipt['status'] == 1 else "failed"
            
            return {
                "status": status,
                "block_number": receipt['blockNumber'],
                "gas_used": receipt['gasUsed'],
                "from": receipt['from'],
                "to": receipt['to'],
                "tx_hash": tx_hash
            }
        except Exception as e:
            # Transaction might be pending
            try:
                tx = self.w3.eth.get_transaction(tx_hash)
                return {
                    "status": "pending",
                    "from": tx['from'],
                    "to": tx['to'],
                    "tx_hash": tx_hash
                }
            except:
                return {"status": "not_found", "tx_hash": tx_hash}
    
    def send_eth(self, from_private_key, to_address, amount_eth):
        """Send ETH with safety checks"""
        # Safety check
        if amount_eth > SAFETY_LIMITS["max_eth_per_transaction"]:
            print(f"⚠ Amount exceeds safety limit of {SAFETY_LIMITS['max_eth_per_transaction']} ETH")
            return None
        
        if amount_eth > SAFETY_LIMITS["require_confirmation_above_eth"] and FEATURES["confirm_before_send"]:
            print(f"⚠ Large transaction detected: {amount_eth} ETH")
            confirm = input("Type 'CONFIRM' to proceed: ")
            if confirm != "CONFIRM":
                print("❌ Transaction cancelled")
                return None
        
        account = Account.from_key(from_private_key)
        from_address = account.address
        
        # Get gas price
        gas_price = int(self.w3.eth.gas_price * GAS_PRICE_MULTIPLIER)
        
        # Build transaction
        transaction = {
            'nonce': self.w3.eth.get_transaction_count(from_address),
            'to': Web3.to_checksum_address(to_address),
            'value': self.w3.to_wei(amount_eth, 'ether'),
            'gas': GAS_LIMITS["eth_transfer"],
            'gasPrice': gas_price,
            'chainId': self.w3.eth.chain_id
        }
        
        # Sign and send
        signed_txn = self.w3.eth.account.sign_transaction(transaction, from_private_key)
        tx_hash = self.w3.eth.send_raw_transaction(signed_txn.rawTransaction)
        
        return tx_hash.hex()
    
    def send_erc20(self, from_private_key, token_address, to_address, amount):
        """Send ERC-20 tokens with safety checks"""
        # Safety check
        if amount > SAFETY_LIMITS["max_token_per_transaction"]:
            print(f"⚠ Amount exceeds safety limit")
            return None
        
        account = Account.from_key(from_private_key)
        from_address = account.address
        
        # ERC-20 ABI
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
        
        token_contract = self.w3.eth.contract(
            address=Web3.to_checksum_address(token_address),
            abi=erc20_abi
        )
        
        decimals = token_contract.functions.decimals().call()
        amount_in_units = int(amount * (10 ** decimals))
        
        gas_price = int(self.w3.eth.gas_price * GAS_PRICE_MULTIPLIER)
        
        transaction = token_contract.functions.transfer(
            Web3.to_checksum_address(to_address),
            amount_in_units
        ).build_transaction({
            'from': from_address,
            'nonce': self.w3.eth.get_transaction_count(from_address),
            'gas': GAS_LIMITS["erc20_transfer"],
            'gasPrice': gas_price,
            'chainId': self.w3.eth.chain_id
        })
        
        signed_txn = self.w3.eth.account.sign_transaction(transaction, from_private_key)
        tx_hash = self.w3.eth.send_raw_transaction(signed_txn.rawTransaction)
        
        return tx_hash.hex()
    
    # ========================================================================
    # AI PARSING
    # ========================================================================
    
    def parse_command_with_ollama(self, user_command):
        """Use Ollama to parse user intent"""
        prompt = f"""{SYSTEM_PROMPT}

User command: "{user_command}"

{RESPONSE_FORMAT}
JSON:"""

        try:
            response = requests.post(
                OLLAMA_CONFIG["endpoint"],
                json={
                    "model": OLLAMA_CONFIG["model"],
                    "prompt": prompt,
                    "stream": False
                },
                timeout=OLLAMA_CONFIG["timeout"]
            )
            
            result = response.json()
            llm_output = result.get("response", "")
            
            json_start = llm_output.find('{')
            json_end = llm_output.rfind('}') + 1
            
            if json_start != -1 and json_end > json_start:
                json_str = llm_output[json_start:json_end]
                return json.loads(json_str)
            
            return {"action": "unknown"}
            
        except Exception as e:
            print(f"Error with Ollama: {e}")
            print("Make sure Ollama is running: ollama serve")
            return {"action": "unknown"}
    
    def parse_command_with_groq(self, user_command):
        """Use Groq API to parse user intent"""
        if not self.groq_api_key:
            print("⚠ GROQ_API_KEY not set. Get one at https://console.groq.com")
            return {"action": "unknown"}
        
        prompt = f"""{SYSTEM_PROMPT}

User command: "{user_command}"

{RESPONSE_FORMAT}
JSON:"""

        try:
            response = requests.post(
                GROQ_CONFIG["endpoint"],
                headers={
                    "Authorization": f"Bearer {self.groq_api_key}",
                    "Content-Type": "application/json"
                },
                json={
                    "model": GROQ_CONFIG["model"],
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": GROQ_CONFIG["temperature"]
                },
                timeout=GROQ_CONFIG["timeout"]
            )
            
            result = response.json()
            llm_output = result["choices"][0]["message"]["content"]
            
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
        """Parse command using selected LLM"""
        if self.llm_provider == "groq":
            return self.parse_command_with_groq(user_command)
        else:
            return self.parse_command_with_ollama(user_command)
    
    # ========================================================================
    # COMMAND EXECUTION
    # ========================================================================
    
    def execute_command(self, user_command, wallet_private_key=None):
        """Execute user command"""
        if FEATURES["show_detailed_logs"]:
            print(f"\n📝 Command: {user_command}")
            print("🤖 AI parsing...")
        
        parsed = self.parse_command(user_command)
        
        if FEATURES["show_detailed_logs"]:
            print(f"✓ Understood: {json.dumps(parsed, indent=2)}")
        
        action = parsed.get("action")
        
        try:
            # Create wallet
            if action == "create_wallet":
                wallet = self.create_burner_wallet()
                print(f"\n✓ Created burner wallet!")
                print(f"  Address: {wallet['address']}")
                print(f"  Private Key: {wallet['private_key']}")
                print(f"  ⚠ SAVE THIS - it's not stored anywhere!")
                return wallet
            
            # Check ETH balance
            elif action == "check_balance":
                address = parsed.get("to_address")
                if not address:
                    print("❌ No address provided")
                    return None
                
                balance = self.get_balance(address)
                print(f"\n✓ Balance of {address}: {balance} ETH")
                return balance
            
            # Check token balance
            elif action == "check_token_balance":
                address = parsed.get("to_address")
                token_address = parsed.get("token_address")
                
                if not address or not token_address:
                    print("❌ Need both wallet address and token address")
                    return None
                
                result = self.get_token_balance(address, token_address)
                print(f"\n✓ Token balance:")
                print(f"  Address: {address}")
                print(f"  Token: {result['symbol']}")
                print(f"  Balance: {result['balance']} {result['symbol']}")
                return result
            
            # Get gas price
            elif action == "get_gas_price":
                result = self.get_gas_price()
                print(f"\n✓ Current gas price:")
                print(f"  Base: {result['gas_price_gwei']:.2f} Gwei")
                print(f"  Adjusted: {result['adjusted_gwei']:.2f} Gwei")
                print(f"  Multiplier: {result['multiplier']}")
                return result
            
            # Check transaction
            elif action == "check_transaction":
                tx_hash = parsed.get("tx_hash")
                if not tx_hash:
                    print("❌ No transaction hash provided")
                    return None
                
                result = self.check_transaction_status(tx_hash)
                print(f"\n✓ Transaction status:")
                print(f"  Status: {result['status']}")
                if result['status'] != "not_found":
                    print(f"  From: {result.get('from', 'N/A')}")
                    print(f"  To: {result.get('to', 'N/A')}")
                    if result['status'] != "pending":
                        print(f"  Block: {result.get('block_number', 'N/A')}")
                        print(f"  Gas Used: {result.get('gas_used', 'N/A')}")
                return result
            
            # Send ETH
            elif action == "send_eth":
                if not wallet_private_key:
                    print("❌ Need private key to send ETH")
                    return None
                
                to_address = parsed.get("to_address")
                amount = parsed.get("amount", 0)
                
                tx_hash = self.send_eth(wallet_private_key, to_address, amount)
                if tx_hash:
                    print(f"\n✓ ETH sent!")
                    print(f"  Transaction: {tx_hash}")
                return tx_hash
            
            # Send ERC-20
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
                if tx_hash:
                    print(f"\n✓ ERC-20 tokens sent!")
                    print(f"  Transaction: {tx_hash}")
                return tx_hash
            
            else:
                print("❌ Could not understand command. Try being more specific!")
                print("Available commands: create wallet, check balance, send ETH, send tokens")
                return None
                
        except Exception as e:
            print(f"❌ Error executing: {e}")
            import traceback
            if FEATURES["show_detailed_logs"]:
                traceback.print_exc()
            return None


# Example usage
if __name__ == "__main__":
    RPC_URL = os.getenv("RPC_URL", "https://sepolia.infura.io/v3/YOUR_PROJECT_ID")
    
    agent = AICryptoAgent(rpc_url=RPC_URL, llm_provider="ollama")
    
    print("\n" + "="*60)
    print("AI CRYPTO AGENT v2.0 - Ready!")
    print("="*60)
    
    # Test commands
    print("\n--- Example 1: Create Wallet ---")
    agent.execute_command("Create a new burner wallet for me")
    
    print("\n--- Example 2: Check Balance ---")
    agent.execute_command("What's the balance of 0x742d35Cc6634C0532925a3b844Bc454e4438f44e")
    
    print("\n--- Example 3: Get Gas Price ---")
    agent.execute_command("What's the current gas price?")
    
    print("\n" + "="*60)
    print("✓ All systems ready!")
    print("💡 Edit knowledge_base.py to customize behavior")
    print("="*60)
