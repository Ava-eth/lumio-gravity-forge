"""
Interactive AI Crypto Agent CLI
Talk to your AI agent in natural language!
"""

import os
from ai_crypto_agent import AICryptoAgent
from dotenv import load_dotenv

load_dotenv()

def print_banner():
    print("\n" + "="*70)
    print("🤖 AI CRYPTO AGENT - Interactive Mode")
    print("="*70)
    print("I understand English! Try commands like:")
    print("  • 'Create a burner wallet'")
    print("  • 'Check balance of 0x...'")
    print("  • 'Send 0.01 ETH to 0x...'")
    print("  • 'Transfer 50 USDC to 0x...'")
    print("\nType 'quit' to exit")
    print("="*70 + "\n")

def main():
    # Load config
    rpc_url = os.getenv("RPC_URL", "https://sepolia.infura.io/v3/YOUR_PROJECT_ID")
    llm_provider = os.getenv("LLM_PROVIDER", "ollama")
    wallet_key = os.getenv("WALLET_PRIVATE_KEY", None)
    
    # Initialize agent
    try:
        agent = AICryptoAgent(rpc_url=rpc_url, llm_provider=llm_provider)
    except Exception as e:
        print(f"❌ Failed to connect: {e}")
        print("\nMake sure:")
        print("1. RPC_URL is set in .env")
        print("2. Ollama is running (if using ollama)")
        print("3. Internet connection is active")
        return
    
    print_banner()
    
    # Check if wallet is configured
    if wallet_key:
        print("✓ Wallet configured for transactions\n")
    else:
        print("⚠ No wallet configured - you can create wallets and check balances")
        print("  To send transactions, add WALLET_PRIVATE_KEY to .env\n")
    
    # Chat loop
    while True:
        try:
            # Get user input
            command = input("You: ").strip()
            
            if not command:
                continue
            
            if command.lower() in ['quit', 'exit', 'q']:
                print("\n👋 Goodbye!\n")
                break
            
            # Execute command
            agent.execute_command(command, wallet_private_key=wallet_key)
            print()  # Extra line for readability
            
        except KeyboardInterrupt:
            print("\n\n👋 Goodbye!\n")
            break
        except Exception as e:
            print(f"❌ Error: {e}\n")

if __name__ == "__main__":
    main()
