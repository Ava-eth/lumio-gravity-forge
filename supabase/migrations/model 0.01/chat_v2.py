"""
Interactive AI Crypto Agent CLI v2.0
Enhanced with plugin support and better UX
"""

import os
from ai_crypto_agent_v2 import AICryptoAgent
from knowledge_base import VERSION
from dotenv import load_dotenv

load_dotenv()

def print_banner():
    print("\n" + "="*70)
    print(f"🤖 AI CRYPTO AGENT v{VERSION} - Interactive Mode")
    print("="*70)
    print("I understand English! Try these commands:")
    print()
    print("💰 Wallet Commands:")
    print("  • 'Create a burner wallet'")
    print("  • 'Check balance of 0x...'")
    print("  • 'Check USDC balance of 0x... at 0xA0b...'")
    print()
    print("💸 Transaction Commands:")
    print("  • 'Send 0.01 ETH to 0x...'")
    print("  • 'Transfer 50 USDC to 0x...'")
    print()
    print("⛽ Gas & Info Commands:")
    print("  • 'What's the current gas price?'")
    print("  • 'Check transaction 0x...'")
    print()
    print("Type 'help' for more commands, 'quit' to exit")
    print("="*70 + "\n")

def print_help():
    print("\n" + "="*70)
    print("📚 AVAILABLE COMMANDS")
    print("="*70)
    print()
    print("Wallet Management:")
    print("  create wallet          - Generate new burner wallet")
    print("  check balance 0x...    - Check ETH balance")
    print("  check tokens 0x...     - Check ERC-20 balance")
    print()
    print("Transactions:")
    print("  send 0.1 ETH to 0x...         - Send Ethereum")
    print("  send 100 USDC to 0x...        - Send ERC-20 tokens")
    print("  check transaction 0x...       - Check tx status")
    print()
    print("Gas & Network:")
    print("  gas price              - Current gas price")
    print("  estimate cost          - Estimate tx cost")
    print()
    print("System:")
    print("  help                   - Show this help")
    print("  clear                  - Clear screen")
    print("  quit/exit              - Exit program")
    print("="*70 + "\n")

def print_config_status(agent):
    """Print current configuration"""
    print("⚙️  Configuration:")
    print(f"  Network: Chain ID {agent.w3.eth.chain_id}")
    print(f"  Connected: {agent.w3.is_connected()}")
    print(f"  LLM Provider: {agent.llm_provider}")
    
    # Check wallet
    wallet_key = os.getenv("WALLET_PRIVATE_KEY")
    if wallet_key:
        print(f"  Wallet: ✓ Configured")
    else:
        print(f"  Wallet: ⚠ Not configured (read-only mode)")
    print()

def handle_shortcuts(command):
    """Handle command shortcuts"""
    shortcuts = {
        'h': 'help',
        'q': 'quit',
        'c': 'clear',
        'gp': 'gas price',
        'cb': 'check balance',
    }
    return shortcuts.get(command.lower(), command)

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
    print_config_status(agent)
    
    # Chat loop
    command_history = []
    
    while True:
        try:
            # Get user input
            command = input("You: ").strip()
            
            if not command:
                continue
            
            # Handle shortcuts
            command = handle_shortcuts(command)
            
            # Save to history
            command_history.append(command)
            
            # Handle special commands
            if command.lower() in ['quit', 'exit', 'q']:
                print("\n👋 Goodbye! Stay safe out there!\n")
                break
            
            elif command.lower() in ['help', 'h']:
                print_help()
                continue
            
            elif command.lower() in ['clear', 'cls']:
                os.system('clear' if os.name != 'nt' else 'cls')
                print_banner()
                print_config_status(agent)
                continue
            
            elif command.lower() == 'history':
                print("\n📜 Command History:")
                for i, cmd in enumerate(command_history[-10:], 1):
                    print(f"  {i}. {cmd}")
                print()
                continue
            
            elif command.lower() == 'config':
                print()
                print_config_status(agent)
                continue
            
            # Execute command through AI
            try:
                agent.execute_command(command, wallet_private_key=wallet_key)
            except KeyboardInterrupt:
                print("\n⚠ Command interrupted")
            except Exception as e:
                print(f"❌ Error: {e}")
                print("💡 Try 'help' to see available commands")
            
            print()  # Extra line for readability
            
        except KeyboardInterrupt:
            print("\n\n👋 Goodbye!\n")
            break
        except EOFError:
            print("\n\n👋 Goodbye!\n")
            break
        except Exception as e:
            print(f"❌ Unexpected error: {e}\n")

if __name__ == "__main__":
    main()
