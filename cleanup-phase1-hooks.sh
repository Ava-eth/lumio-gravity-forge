#!/bin/bash

# 🧹 LUMIO Codebase Cleanup Script - Phase 1: Unused Hooks
# This script safely removes unused hooks with backup

set -e  # Exit on error

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$SCRIPT_DIR"
HOOKS_DIR="$PROJECT_DIR/src/hooks"
BACKUP_DIR="$PROJECT_DIR/.cleanup-backup/hooks-$(date +%Y%m%d_%H%M%S)"

echo "🧹 LUMIO Codebase Cleanup - Phase 1"
echo "═══════════════════════════════════"
echo ""
echo "📍 Project: $PROJECT_DIR"
echo "📁 Hooks Dir: $HOOKS_DIR"
echo "💾 Backup Dir: $BACKUP_DIR"
echo ""

# Create backup directory
mkdir -p "$BACKUP_DIR"
echo "✅ Created backup directory"

# List of unused hooks to delete
UNUSED_HOOKS=(
    "use-mobile.tsx"
    "useActiveListings.ts"
    "useBootcamp.ts"
    "useCollectionFloorPrice.ts"
    "useCollectionStatsHelper.ts"
    "useCommissions.ts"
    "useFollowedContent.ts"
    "useMarketplaceListings.ts"
    "useMarketplaceListingsOptimized.ts"
    "useMarketplaceNFTs.ts"
    "useNFTMetadata.ts"
    "usePrivacyAwareProfile.ts"
    "useSecureUserData.ts"
    "useSilentAutoSync.ts"
    "useWalletAllNFTs.ts"
    "useWalletNFTsFromMetadata.ts"
    "useWalletNFTsHybrid.ts"
)

echo ""
echo "📋 Will delete ${#UNUSED_HOOKS[@]} unused hooks:"
echo "─────────────────────────────────"
for hook in "${UNUSED_HOOKS[@]}"; do
    echo "  ❌ $hook"
done

echo ""
read -p "⚠️  Continue with deletion? (y/N): " -n 1 -r
echo ""

if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "❌ Cleanup cancelled"
    exit 1
fi

echo ""
echo "🔄 Starting cleanup..."
echo ""

# Backup and delete each hook
DELETED_COUNT=0
SKIPPED_COUNT=0

for hook in "${UNUSED_HOOKS[@]}"; do
    HOOK_PATH="$HOOKS_DIR/$hook"
    
    if [ -f "$HOOK_PATH" ]; then
        # Backup
        cp "$HOOK_PATH" "$BACKUP_DIR/" 2>/dev/null && \
        echo "💾 Backed up: $hook"
        
        # Delete
        rm "$HOOK_PATH" && \
        echo "❌ Deleted: $hook" && \
        ((DELETED_COUNT++))
    else
        echo "⏭️  Skipped (not found): $hook"
        ((SKIPPED_COUNT++))
    fi
done

echo ""
echo "═══════════════════════════════════"
echo "✅ Cleanup Phase 1 Complete!"
echo "═══════════════════════════════════"
echo "📊 Results:"
echo "  ✅ Deleted: $DELETED_COUNT hooks"
echo "  ⏭️  Skipped: $SKIPPED_COUNT hooks"
echo "  💾 Backup: $BACKUP_DIR"
echo ""
echo "🔍 Next steps:"
echo "  1. Run: npm run build"
echo "  2. Run: npx tsc --noEmit"
echo "  3. Test the application"
echo ""
echo "💡 To restore, copy files from: $BACKUP_DIR"
echo ""
