# Setup session with cookies and headers
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$session.UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36"
$session.Cookies.Add((New-Object System.Net.Cookie("__cf_bm", "QmXPNOQa6ERzqGrpvgb8Knf5HBhtb356LdQAQe2vwcc-1762961518-1.0.1.1-dX8ScLKutrh7dpDP0slU03Ia.5tcHXBlK0eWiV5egtrtvKQaJnP4wZkDrVPZpgSamrlots3m6TU.xmqBePteV7V6Iu84P22YqqQulJcRBjU", "/", ".okx.com")))
$session.Cookies.Add((New-Object System.Net.Cookie("OptanonConsent", "isGpcEnabled=0&datestamp=Wed+Nov+12+2025+16%3A39%3A15+GMT%2B0100+(West+Africa+Standard+Time)&version=202212.1.0&isIABGlobal=false&hosts=&consentId=d47c168b-9f50-4c07-bcc9-5c0454758191&interactionCount=1&landingPath=NotLandingPage&groups=C0004%3A1%2CC0002%3A1%2CC0003%3A1%2CC0001%3A1", "/", ".okx.com")))

$headers = @{
  "accept"="application/json"
  "accept-encoding"="gzip, deflate, br, zstd"
  "accept-language"="en-US,en;q=0.9"
  "referer"="https://web3.okx.com/explorer/gravity-alpha/token-list/nft"
  "sec-ch-ua"="`"Chromium`";v=`"142`", `"Google Chrome`";v=`"142`", `"Not_A Brand`";v=`"99`""
  "sec-ch-ua-mobile"="?0"
  "sec-ch-ua-platform"="`"Windows`""
  "sec-fetch-dest"="empty"
  "sec-fetch-mode"="cors"
  "sec-fetch-site"="same-origin"
}

$allCollections = @()
$offset = 0
$limit = 100

Write-Host "Fetching NFT collections from OKX..." -ForegroundColor Cyan

do {
    $timestamp = [DateTimeOffset]::Now.ToUnixTimeMilliseconds()
    $url = "https://web3.okx.com/explorer-api/priapi/v1/lite/evm/nfts?offset=$offset&limit=$limit&chain=gravity&t=$timestamp"
    
    Write-Host "Fetching offset $offset..." -ForegroundColor Yellow
    
    try {
        $response = Invoke-RestMethod -Uri $url -Method GET -WebSession $session -Headers $headers
        
        if ($response.data -and $response.data.hits) {
            $hits = $response.data.hits
            $allCollections += $hits
            Write-Host "  Found $($hits.Count) collections (Total: $($allCollections.Count))" -ForegroundColor Green
            
            if ($hits.Count -lt $limit) {
                Write-Host "  Reached end of results" -ForegroundColor Yellow
                break
            }
            
            $offset += $limit
            Start-Sleep -Milliseconds 500
        } else {
            Write-Host "  No more data" -ForegroundColor Yellow
            break
        }
    } catch {
        Write-Host "  Error: $($_.Exception.Message)" -ForegroundColor Red
        break
    }
} while ($true)

Write-Host "`nTotal collections fetched: $($allCollections.Count)" -ForegroundColor Cyan
Write-Host "Generating TypeScript array..." -ForegroundColor Cyan

# Generate the TypeScript array
$output = "// Known Gravity NFT contracts (fetched from OKX on $(Get-Date -Format 'yyyy-MM-dd'))`n"
$output += "// Total: $($allCollections.Count) collections`n"
$output += "const KNOWN_GRAVITY_CONTRACTS: ``0x`${string}``[] = [`n"

foreach ($collection in $allCollections) {
    $address = $collection.contractAddress.ToLower()
    $name = $collection.tokenName -replace "'", "'" -replace '"', '\"'
    if ($address) {
        $output += "  '$address',  // $name`n"
    }
}

$output += "];`n"

# Save to file
$output | Out-File -FilePath "known-gravity-contracts.ts" -Encoding UTF8

Write-Host "`nSaved to known-gravity-contracts.ts" -ForegroundColor Green
Write-Host "`nFirst 10 collections:" -ForegroundColor Cyan
$allCollections | Select-Object -First 10 | ForEach-Object {
    Write-Host "  $($_.contractAddress) - $($_.tokenName)"
}
