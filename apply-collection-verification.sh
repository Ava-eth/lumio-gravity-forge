#!/bin/bash

# Script to apply collection verification sync migration
# This script helps apply the database migration to Supabase

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📦 Collection Verification Badge - Migration Helper"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "This migration will:"
echo "  ✅ Sync user_contracts.is_verified with users.is_verified_creator"
echo "  ✅ Add automatic triggers for future verification changes"
echo "  ✅ Auto-verify new collections from verified creators"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check if migration file exists
if [ ! -f "supabase/migrations/20251206_sync_collection_verification.sql" ]; then
    echo "❌ Error: Migration file not found!"
    echo "   Expected: supabase/migrations/20251206_sync_collection_verification.sql"
    exit 1
fi

echo "📋 Migration file found: 20251206_sync_collection_verification.sql"
echo ""

# Display options
echo "How would you like to apply this migration?"
echo ""
echo "Option 1: Supabase Dashboard (Recommended)"
echo "  1. Go to: https://supabase.com/dashboard/project/qgpfqigfgnlexepgkncd/sql"
echo "  2. Copy the SQL from: supabase/migrations/20251206_sync_collection_verification.sql"
echo "  3. Paste into SQL Editor"
echo "  4. Click 'Run'"
echo ""
echo "Option 2: Supabase CLI"
echo "  Run: supabase db push"
echo ""
echo "Option 3: Copy SQL to clipboard (macOS/Linux with xclip)"
echo ""

read -p "Enter choice (1/2/3) or 'q' to quit: " choice

case $choice in
    1)
        echo ""
        echo "📋 Opening Supabase SQL Editor in browser..."
        echo "📄 Migration file location: $(pwd)/supabase/migrations/20251206_sync_collection_verification.sql"
        echo ""
        echo "Manual steps:"
        echo "  1. Open the file in your editor"
        echo "  2. Copy all SQL content"
        echo "  3. Paste into Supabase Dashboard SQL Editor"
        echo "  4. Click Run"
        ;;
    2)
        echo ""
        echo "🚀 Running Supabase CLI..."
        if command -v supabase &> /dev/null; then
            supabase db push
        else
            echo "❌ Supabase CLI not found!"
            echo "   Install: npm install -g supabase"
            exit 1
        fi
        ;;
    3)
        echo ""
        if command -v pbcopy &> /dev/null; then
            # macOS
            cat supabase/migrations/20251206_sync_collection_verification.sql | pbcopy
            echo "✅ SQL copied to clipboard (macOS)!"
        elif command -v xclip &> /dev/null; then
            # Linux
            cat supabase/migrations/20251206_sync_collection_verification.sql | xclip -selection clipboard
            echo "✅ SQL copied to clipboard (Linux)!"
        else
            echo "❌ Clipboard tool not found (pbcopy/xclip)"
            echo "   Please manually copy the file content"
        fi
        ;;
    q|Q)
        echo "Cancelled."
        exit 0
        ;;
    *)
        echo "Invalid choice. Please run again."
        exit 1
        ;;
esac

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📚 Documentation: COLLECTION_VERIFICATION_FIX.md"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
