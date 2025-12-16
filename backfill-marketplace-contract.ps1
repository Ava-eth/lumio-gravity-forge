# Read .env file
$envFile = Get-Content .env.local -ErrorAction SilentlyContinue
if (-not $envFile) { $envFile = Get-Content .env -ErrorAction SilentlyContinue }

$supabaseUrl = $null
$serviceKey = $null

foreach ($line in $envFile) {
  if ($line -match '^\s*VITE_SUPABASE_URL\s*=\s*(.+)') {
    $supabaseUrl = $matches[1].Trim()
  }
  if ($line -match '^\s*SUPABASE_SERVICE_ROLE_KEY\s*=\s*(.+)') {
    $serviceKey = $matches[1].Trim()
  }
}

if (-not $supabaseUrl -or -not $serviceKey) {
  Write-Host "❌ Could not find Supabase credentials in .env"
  Write-Host "Looking for VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY"
  exit 1
}

Write-Host "✅ Loaded Supabase credentials from .env"
Write-Host "URL: $supabaseUrl"
Write-Host ""

$V1_MP = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'
$V2_MP = '0x7626b51d7dc02d4ffe15336fcf26bacea2ff6140'

$headers = @{
  'apikey' = $serviceKey
  'Authorization' = "Bearer $serviceKey"
}

# Get all active listings with NULL marketplace_contract
Write-Host "Finding marketplace_items with NULL marketplace_contract..."
$query1 = 'is_active=eq.true'
$query2 = 'marketplace_contract=is.null'
$query3 = 'select=contract_address,token_id'
$uri = "$supabaseUrl/rest/v1/marketplace_items?$query1&$query2&$query3"
$nullItems = Invoke-RestMethod -Uri $uri -Headers $headers

Write-Host "Found $($nullItems.Count) items with NULL marketplace_contract`n"

if ($nullItems.Count -eq 0) {
  Write-Host "✅ No items to backfill"
  exit 0
}

$updated = 0
$failed = 0

foreach ($item in $nullItems) {
  # Get NFT metadata
  try {
    $addr = $item.contract_address.ToLower()
    $tid = $item.token_id
    $metaq1 = "collection_address=eq.$addr"
    $metaq2 = "token_id=eq.$tid"
    $metaq3 = 'select=marketplace_contract,owner_address'
    $metaUri = "$supabaseUrl/rest/v1/nft_metadata?$metaq1&$metaq2&$metaq3"
    $nftMeta = Invoke-RestMethod -Uri $metaUri -Headers $headers | Select-Object -First 1
    
    if (-not $nftMeta) {
      Write-Host "⚠️  No metadata for $($item.contract_address)/$($item.token_id)"
      $failed++
      continue
    }

    # Determine marketplace contract
    $mpContract = $null
    if ($nftMeta.marketplace_contract) {
      $mpContract = $nftMeta.marketplace_contract
    } elseif ($nftMeta.owner_address -eq $V1_MP.ToLower()) {
      $mpContract = $V1_MP.ToLower()
    } elseif ($nftMeta.owner_address -eq $V2_MP.ToLower()) {
      $mpContract = $V2_MP.ToLower()
    }

    if (-not $mpContract) {
      Write-Host "⚠️  Cannot determine marketplace for $($item.contract_address)/$($item.token_id) (owner: $($nftMeta.owner_address))"
      $failed++
      continue
    }

    # Update marketplace_items
    $body = @{ marketplace_contract = $mpContract } | ConvertTo-Json
    $updateHeaders = @{
      'apikey' = $serviceKey
      'Authorization' = "Bearer $serviceKey"
      'Content-Type' = 'application/json'
      'Prefer' = 'return=minimal'
    }

    $upq1 = "contract_address=eq.$addr"
    $upq2 = "token_id=eq.$tid"
    $updateUri = "$supabaseUrl/rest/v1/marketplace_items?$upq1&$upq2"
    Invoke-RestMethod -Uri $updateUri -Headers $updateHeaders -Method Patch -Body $body | Out-Null
    
    Write-Host "Done $addr/$tid to $mpContract"
    $updated++
  } catch {
    Write-Host "❌ Failed to process $($item.contract_address)/$($item.token_id): $_"
    $failed++
  }
}

Write-Host ""
Write-Host "Summary:"
Write-Host "   Updated: $updated"
Write-Host "   Failed:  $failed"
$total = $nullItems.Count
Write-Host "   Total:   $total"
