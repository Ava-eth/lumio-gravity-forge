"""
Plugin Template
Copy this file to create new features without modifying core code!

Example: plugins/uniswap_plugin.py, plugins/nft_plugin.py, etc.
"""

class PluginTemplate:
    """
    Base class for all plugins
    Copy and modify this to create new features
    """
    
    def __init__(self, agent):
        """
        Initialize plugin with access to main agent
        
        Args:
            agent: Instance of AICryptoAgent
        """
        self.agent = agent
        self.w3 = agent.w3
        self.name = "template_plugin"
        self.version = "1.0.0"
    
    def get_commands(self):
        """
        Return list of commands this plugin handles
        
        Returns:
            dict: Command definitions
        """
        return {
            "example_action": {
                "description": "Description of what this does",
                "parameters": ["param1", "param2"],
                "example": "Do something with 0x123..."
            }
        }
    
    def can_handle(self, action):
        """
        Check if this plugin can handle the action
        
        Args:
            action: Action string from AI parser
            
        Returns:
            bool: True if this plugin handles this action
        """
        return action in self.get_commands()
    
    def execute(self, action, params):
        """
        Execute the action
        
        Args:
            action: Action to perform
            params: Parsed parameters from AI
            
        Returns:
            Result of the action
        """
        if action == "example_action":
            return self.example_action(params)
        
        return None
    
    def example_action(self, params):
        """
        Example action implementation
        
        Args:
            params: Dictionary with parameters
        """
        print("Example plugin action executed!")
        return {"status": "success"}


# ============================================================================
# EXAMPLE PLUGIN: Gas Tracker
# ============================================================================

class GasTrackerPlugin:
    """
    Track and predict optimal gas prices
    """
    
    def __init__(self, agent):
        self.agent = agent
        self.w3 = agent.w3
        self.name = "gas_tracker"
        self.version = "1.0.0"
        self.history = []
    
    def get_commands(self):
        return {
            "track_gas": {
                "description": "Start tracking gas prices",
                "parameters": [],
                "example": "Track gas prices"
            },
            "predict_gas": {
                "description": "Predict best time to transact",
                "parameters": [],
                "example": "When should I send this transaction?"
            }
        }
    
    def can_handle(self, action):
        return action in ["track_gas", "predict_gas"]
    
    def execute(self, action, params):
        if action == "track_gas":
            return self.track_gas()
        elif action == "predict_gas":
            return self.predict_best_time()
        return None
    
    def track_gas(self):
        """Track current gas price"""
        gas_price_wei = self.w3.eth.gas_price
        gas_price_gwei = self.w3.from_wei(gas_price_wei, 'gwei')
        
        self.history.append({
            "timestamp": self.w3.eth.get_block('latest')['timestamp'],
            "price_gwei": float(gas_price_gwei)
        })
        
        print(f"✓ Gas price tracked: {gas_price_gwei:.2f} Gwei")
        return gas_price_gwei
    
    def predict_best_time(self):
        """Simple prediction based on history"""
        if len(self.history) < 2:
            print("⚠ Need more data to predict. Try 'track gas' first.")
            return None
        
        avg_price = sum(h["price_gwei"] for h in self.history) / len(self.history)
        current_price = self.history[-1]["price_gwei"]
        
        if current_price < avg_price * 0.9:
            print(f"✓ Good time! Gas is {((1 - current_price/avg_price) * 100):.1f}% below average")
        else:
            print(f"⚠ Consider waiting. Gas is {((current_price/avg_price - 1) * 100):.1f}% above average")
        
        return {
            "current": current_price,
            "average": avg_price,
            "recommendation": "send_now" if current_price < avg_price else "wait"
        }


# ============================================================================
# EXAMPLE PLUGIN: Token Info
# ============================================================================

class TokenInfoPlugin:
    """
    Get detailed token information
    """
    
    def __init__(self, agent):
        self.agent = agent
        self.w3 = agent.w3
        self.name = "token_info"
        self.version = "1.0.0"
    
    def get_commands(self):
        return {
            "token_info": {
                "description": "Get detailed token information",
                "parameters": ["token_address"],
                "example": "Get info about token 0xA0b..."
            }
        }
    
    def can_handle(self, action):
        return action == "token_info"
    
    def execute(self, action, params):
        if action == "token_info":
            token_address = params.get("token_address")
            return self.get_token_info(token_address)
        return None
    
    def get_token_info(self, token_address):
        """Get comprehensive token info"""
        erc20_abi = [
            {"constant": True, "inputs": [], "name": "name", "outputs": [{"name": "", "type": "string"}], "type": "function"},
            {"constant": True, "inputs": [], "name": "symbol", "outputs": [{"name": "", "type": "string"}], "type": "function"},
            {"constant": True, "inputs": [], "name": "decimals", "outputs": [{"name": "", "type": "uint8"}], "type": "function"},
            {"constant": True, "inputs": [], "name": "totalSupply", "outputs": [{"name": "", "type": "uint256"}], "type": "function"},
        ]
        
        try:
            contract = self.w3.eth.contract(
                address=self.w3.to_checksum_address(token_address),
                abi=erc20_abi
            )
            
            info = {
                "name": contract.functions.name().call(),
                "symbol": contract.functions.symbol().call(),
                "decimals": contract.functions.decimals().call(),
                "total_supply": contract.functions.totalSupply().call(),
            }
            
            print(f"\n✓ Token Information:")
            print(f"  Name: {info['name']}")
            print(f"  Symbol: {info['symbol']}")
            print(f"  Decimals: {info['decimals']}")
            print(f"  Total Supply: {info['total_supply'] / (10 ** info['decimals'])}")
            
            return info
            
        except Exception as e:
            print(f"❌ Error getting token info: {e}")
            return None


# ============================================================================
# HOW TO CREATE YOUR OWN PLUGIN
# ============================================================================

"""
STEP 1: Copy this template
------------------------
cp plugin_template.py plugins/my_plugin.py


STEP 2: Define your plugin class
------------------------
class MyPlugin:
    def __init__(self, agent):
        self.agent = agent
        self.w3 = agent.w3
        self.name = "my_plugin"
    
    def get_commands(self):
        return {
            "my_action": {
                "description": "What it does",
                "parameters": ["param1"],
                "example": "Do my action with 0x..."
            }
        }
    
    def can_handle(self, action):
        return action == "my_action"
    
    def execute(self, action, params):
        # Your code here
        return result


STEP 3: Register in knowledge_base.py
------------------------
Add to SYSTEM_PROMPT:
- my_action: Do something cool

Add to COMMAND_EXAMPLES:
"Do my action with 0x123..."


STEP 4: Load in main agent
------------------------
from plugins.my_plugin import MyPlugin

agent = AICryptoAgent(...)
agent.plugins.append(MyPlugin(agent))


STEP 5: Test it!
------------------------
python chat.py
> Do my action with 0x123...
"""
