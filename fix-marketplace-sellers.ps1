# Fix marketplace_items sellers - PowerShell version
$supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co'
$supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'

$V1_MARKETPLACE = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473'
$V2_MARKETPLACE = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140'

Write-Host "🔧 Syncing marketplace_items from nft_metadata...`n" -ForegroundColor Cyan

# Function to sync listings from nft_metadata
function Sync-MarketplaceListings {
    param($marketplaceAddress, $marketplaceName)
    
    Write-Host "📦 Checking $marketplaceName..." -ForegroundColor Yellow
    
    # Get all NFTs owned by marketplace (these are listed)
    $uri = "$supabaseUrl/rest/v1/nft_metadata?owner_address=eq.$($marketplaceAddress.ToLower())&is_listed=eq.true&select=collection_address,token_id,seller_address,price"
    $headers = @{
        'apikey' = $supabaseKey
        'Authorization' = "Bearer $supabaseKey"
    }
    
    $nfts = Invoke-RestMethod -Uri $uri -Headers $headers -Method Get
    Write-Host "  Found $($nfts.Count) listings in nft_metadata" -ForegroundColor Gray
    
    $synced = 0
    foreach ($nft in $nfts) {
        if (-not $nft.seller_address -or $nft.seller_address -eq $marketplaceAddress.ToLower()) {
            Write-Host "  ⚠️ Skipping $($nft.collection_address)/$($nft.token_id) - no seller" -ForegroundColor DarkYellow
            continue
        }
        
        # Upsert to marketplace_items
        $body = @{
            contract_address = $nft.collection_address.ToLower()
            token_id = $nft.token_id
            seller_wallet_address = $nft.seller_address.ToLower()
            marketplace_contract = $marketplaceAddress.ToLower()
            price = if ($nft.price) { $nft.price } else { 0 }
            is_active = $true
            listing_type = 'fixed_price'
            updated_at = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
        } | ConvertTo-Json
        
        $upsertHeaders = @{
            'apikey' = $supabaseKey
            'Authorization' = "Bearer $supabaseKey"
            'Content-Type' = 'application/json'
            'Prefer' = 'resolution=merge-duplicates'
        }
        
        try {
            $null = Invoke-RestMethod -Uri "$supabaseUrl/rest/v1/marketplace_items" -Headers $upsertHeaders -Method Post -Body $body
            $synced++
            Write-Host "  ✅ Synced $($nft.collection_address)/$($nft.token_id) - seller: $($nft.seller_address)" -ForegroundColor Green
        } catch {
            Write-Host "  ❌ Failed to sync $($nft.collection_address)/$($nft.token_id): $($_.Exception.Message)" -ForegroundColor Red
        }
    }
    
    Write-Host "  ✅ Synced $synced/$($nfts.Count) listings`n" -ForegroundColor Green
}

# Sync both marketplaces
Sync-MarketplaceListings -marketplaceAddress $V1_MARKETPLACE -marketplaceName "Marketplace V1"
Sync-MarketplaceListings -marketplaceAddress $V2_MARKETPLACE -marketplaceName "Marketplace V2"

Write-Host "`n🎉 Done! Refresh your profile to see the updated listings." -ForegroundColor Green
