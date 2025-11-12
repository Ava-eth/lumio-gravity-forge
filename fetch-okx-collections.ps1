# Fetch all NFT collections from OKX Gravity explorer
$allCollections = @()
$page = 1
$limit = 100
$totalFetched = 0

Write-Host "Fetching NFT collections from OKX Gravity explorer..." -ForegroundColor Cyan

do {
    Write-Host "Fetching page $page..." -ForegroundColor Yellow
    
    $body = @{
        chainIndex = "1625"
        tokenType = "nft"
        page = "$page"
        limit = "$limit"
    } | ConvertTo-Json
    
    try {
        $response = Invoke-RestMethod -Uri "https://www.okx.com/api/v5/explorer/blockchain/token-list" `
            -Method POST `
            -Body $body `
            -ContentType "application/json" `
            -Headers @{
                "User-Agent" = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
                "Accept" = "application/json"
            }
        
        if ($response.code -eq "0" -and $response.data.tokenList) {
            $collections = $response.data.tokenList
            $allCollections += $collections
            $totalFetched += $collections.Count
            Write-Host "  Found $($collections.Count) collections (Total: $totalFetched)" -ForegroundColor Green
            
            # Check if we got all collections
            if ($collections.Count -lt $limit) {
                break
            }
            
            $page++
            Start-Sleep -Milliseconds 500  # Be nice to the API
        } else {
            Write-Host "  No more collections found" -ForegroundColor Yellow
            break
        }
    } catch {
        Write-Host "  Error: $($_.Exception.Message)" -ForegroundColor Red
        break
    }
} while ($true)

Write-Host "`nTotal collections fetched: $($allCollections.Count)" -ForegroundColor Cyan
Write-Host "`nGenerating TypeScript array..." -ForegroundColor Cyan

# Generate the TypeScript array
$output = "// Known Gravity NFT contracts (fetched from OKX on $(Get-Date -Format 'yyyy-MM-dd'))`n"
$output += "const KNOWN_GRAVITY_CONTRACTS: ``0x`${string}``[] = [`n"

foreach ($collection in $allCollections) {
    $address = $collection.token.ToLower()
    $name = $collection.tokenContractName -replace "'", "'"  # Escape quotes
    $output += "  '$address',  // $name`n"
}

$output += "];`n"

# Save to file
$output | Out-File -FilePath "known-gravity-contracts.ts" -Encoding UTF8

Write-Host "`nSaved to known-gravity-contracts.ts" -ForegroundColor Green
Write-Host "`nFirst 10 collections:" -ForegroundColor Cyan
$allCollections | Select-Object -First 10 | ForEach-Object {
    Write-Host "  $($_.token) - $($_.tokenContractName)"
}

Write-Host "`nYou can now copy the array from known-gravity-contracts.ts into your hook file." -ForegroundColor Yellow
