#!/bin/bash

# Load environment variables from .env file
if [ -f .env ]; then
    export $(cat .env | grep -v '^#' | xargs)
fi

# Check if PRIVATE_KEY is provided
if [ -z "$PRIVATE_KEY" ]; then
    echo "❌ Error: PRIVATE_KEY not found"
    echo ""
    echo "Please provide your private key as an argument:"
    echo "  ./sync-whitelists.sh 0xYourPrivateKeyHere"
    echo ""
    echo "Or set it as an environment variable:"
    echo "  PRIVATE_KEY=0xYourPrivateKeyHere ./sync-whitelists.sh"
    exit 1
fi

# Export the Supabase anon key (using PUBLISHABLE_KEY as ANON_KEY)
export VITE_SUPABASE_ANON_KEY="${VITE_SUPABASE_PUBLISHABLE_KEY}"

echo "🔄 Starting whitelist sync for all collections..."
echo ""

# Run the sync script
node scripts/sync-all-whitelists-to-blockchain.mjs
