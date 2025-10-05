# NFT Bot API Documentation

This API provides read-only access to NFT contracts, collections, and statistics for building Discord and Telegram bots.

## Base URL
```
https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/nft-bot-api
```

## Authentication
Currently, this API is public and does not require authentication. For production use, consider implementing API key authentication.

## Endpoints

### 1. Get All Contracts
Returns a list of all verified NFT contracts.

**Endpoint:** `GET /contracts`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "contract_address": "0x...",
      "contract_name": "My NFT Collection",
      "contract_symbol": "MNC",
      "max_supply": 10000,
      "mint_price": "0.01",
      "total_minted": 150,
      "deployed_at": "2025-01-15T10:30:00Z",
      "is_verified": true,
      "user_id": "uuid",
      "users": {
        "wallet_address": "0x...",
        "display_name": "Creator Name",
        "is_verified_creator": true
      }
    }
  ],
  "count": 10
}
```

### 2. Get Specific Contract
Returns detailed information about a specific contract including minted NFTs.

**Endpoint:** `GET /contract?address=0x...`

**Query Parameters:**
- `address` (required): Contract address

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "contract_address": "0x...",
    "contract_name": "My NFT Collection",
    "contract_symbol": "MNC",
    "max_supply": 10000,
    "mint_price": "0.01",
    "total_minted": 150,
    "deployed_at": "2025-01-15T10:30:00Z",
    "is_verified": true,
    "users": {
      "wallet_address": "0x...",
      "display_name": "Creator Name",
      "avatar_url": "https://...",
      "is_verified_creator": true
    },
    "nfts": [
      {
        "id": "uuid",
        "name": "NFT #1",
        "image_url": "ipfs://...",
        "token_id": 1,
        "is_minted": true
      }
    ]
  }
}
```

### 3. Get Live Collections
Returns currently active minting collections.

**Endpoint:** `GET /live-collections`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Live Collection",
      "description": "Collection description",
      "featured_image": "https://...",
      "banner_image": "https://...",
      "mint_start_date": "2025-01-15T00:00:00Z",
      "mint_end_date": "2025-01-20T23:59:59Z",
      "is_live_minting": true,
      "creator_id": "uuid",
      "users": {
        "wallet_address": "0x...",
        "display_name": "Creator Name",
        "is_verified_creator": true
      }
    }
  ],
  "count": 5
}
```

### 4. Get Platform Stats
Returns overall platform statistics.

**Endpoint:** `GET /stats?address=0x...` (address is optional)

**Query Parameters:**
- `address` (optional): Filter stats for specific contract address

**Response:**
```json
{
  "success": true,
  "data": {
    "total_nfts_minted": 1250,
    "total_contracts": 45
  }
}
```

## Error Response
```json
{
  "success": false,
  "error": "Error message description"
}
```

## Usage Examples

### Discord Bot Example (Python with discord.py)
```python
import discord
import aiohttp
from discord.ext import commands

bot = commands.Bot(command_prefix='!')
API_BASE = 'https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/nft-bot-api'

@bot.command()
async def contracts(ctx):
    async with aiohttp.ClientSession() as session:
        async with session.get(f'{API_BASE}/contracts') as resp:
            data = await resp.json()
            if data['success']:
                contracts = data['data'][:5]  # Show first 5
                embed = discord.Embed(title="📜 NFT Contracts", color=0x00ff00)
                for contract in contracts:
                    embed.add_field(
                        name=contract['contract_name'],
                        value=f"Address: `{contract['contract_address'][:10]}...`\n"
                              f"Minted: {contract['total_minted']}/{contract['max_supply']}",
                        inline=False
                    )
                await ctx.send(embed=embed)

@bot.command()
async def stats(ctx):
    async with aiohttp.ClientSession() as session:
        async with session.get(f'{API_BASE}/stats') as resp:
            data = await resp.json()
            if data['success']:
                stats = data['data']
                embed = discord.Embed(title="📊 Platform Stats", color=0x0099ff)
                embed.add_field(name="Total NFTs Minted", value=stats['total_nfts_minted'])
                embed.add_field(name="Total Contracts", value=stats['total_contracts'])
                await ctx.send(embed=embed)

bot.run('YOUR_DISCORD_TOKEN')
```

### Telegram Bot Example (Python with python-telegram-bot)
```python
from telegram import Update
from telegram.ext import Application, CommandHandler, ContextTypes
import aiohttp

API_BASE = 'https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/nft-bot-api'

async def contracts_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    async with aiohttp.ClientSession() as session:
        async with session.get(f'{API_BASE}/contracts') as resp:
            data = await resp.json()
            if data['success']:
                contracts = data['data'][:5]
                message = "📜 *NFT Contracts*\n\n"
                for contract in contracts:
                    message += f"*{contract['contract_name']}*\n"
                    message += f"Minted: {contract['total_minted']}/{contract['max_supply']}\n"
                    message += f"Address: `{contract['contract_address']}`\n\n"
                await update.message.reply_text(message, parse_mode='Markdown')

async def stats_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    async with aiohttp.ClientSession() as session:
        async with session.get(f'{API_BASE}/stats') as resp:
            data = await resp.json()
            if data['success']:
                stats = data['data']
                message = f"📊 *Platform Stats*\n\n"
                message += f"Total NFTs Minted: {stats['total_nfts_minted']}\n"
                message += f"Total Contracts: {stats['total_contracts']}"
                await update.message.reply_text(message, parse_mode='Markdown')

def main():
    app = Application.builder().token("YOUR_TELEGRAM_TOKEN").build()
    app.add_handler(CommandHandler("contracts", contracts_command))
    app.add_handler(CommandHandler("stats", stats_command))
    app.run_polling()

if __name__ == '__main__':
    main()
```

## Rate Limiting
Currently no rate limits are enforced. For production use, consider implementing rate limiting on your bot's side.

## Support
For API issues or feature requests, contact the development team through the admin panel.
