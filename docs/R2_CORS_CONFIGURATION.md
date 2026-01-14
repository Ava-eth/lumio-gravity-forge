# R2 CORS Configuration Guide

## Issue
Images hosted on Cloudflare R2 are being blocked by CORS policy:
```
Access to fetch at 'https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/4.json'
from origin 'http://localhost:8080' has been blocked by CORS policy:
No 'Access-Control-Allow-Origin' header is present on the requested resource.
```

## Solution
Add CORS configuration to your R2 bucket to allow access from your domain.

## Steps

### 1. Access R2 Dashboard
1. Log in to Cloudflare Dashboard: https://dash.cloudflare.com/
2. Go to **R2** in the left sidebar
3. Find your bucket: `pub-7d8f128a78dd4918a6034b2bcfb8b5bd`
4. Click on the bucket name

### 2. Configure CORS Settings
1. Click on **Settings** tab
2. Scroll down to **CORS Policy**
3. Click **Add CORS policy**

### 3. Add CORS Rules

#### Development + Production Configuration:
```json
[
  {
    "AllowedOrigins": [
      "http://localhost:8080",
      "http://localhost:5173",
      "https://lumio.markets",
      "https://*.lumio.markets"
    ],
    "AllowedMethods": [
      "GET",
      "HEAD"
    ],
    "AllowedHeaders": [
      "*"
    ],
    "ExposeHeaders": [
      "ETag",
      "Content-Length",
      "Content-Type"
    ],
    "MaxAgeSeconds": 3600
  }
]
```

#### Or Allow All Origins (Less Secure):
```json
[
  {
    "AllowedOrigins": ["*"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag", "Content-Length", "Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

### 4. Save and Test
1. Click **Save**
2. Wait 1-2 minutes for changes to propagate
3. Refresh your application
4. Check browser console for CORS errors

## Verification
After applying CORS configuration, these requests should work:
- `https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/4.json`
- `https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/[any-file]`

## Alternative: Use Custom Domain
For better control and no CORS issues:
1. Set up custom domain: `cdn.lumio.markets`
2. Point to R2 bucket via Cloudflare DNS
3. CORS automatically handled by same origin

## Notes
- CORS only needed for browser requests (not server-side)
- Images displayed in `<img>` tags don't need CORS
- `fetch()` and XMLHttpRequest calls require CORS
- Our image optimization proxy handles CORS automatically for external URLs
