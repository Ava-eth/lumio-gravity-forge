# 🏗️ AI Marketplace Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         USER INTERFACE                           │
│                      (LumioAI Chat Page)                         │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                    ENHANCED AGENT ENGINE                         │
│                  (enhancedAgentEngine.ts)                        │
│                                                                   │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────┐        │
│  │   Pattern   │  │   Database   │  │     Local       │        │
│  │  Matching   │  │   Queries    │  │  Generation     │        │
│  │  (<100ms)   │  │ (200-500ms)  │  │   (1-2s)        │        │
│  └─────────────┘  └──────────────┘  └─────────────────┘        │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                      DATA SOURCES                                │
│                                                                   │
│  ┌──────────────────┐  ┌──────────────────┐  ┌───────────────┐ │
│  │   Supabase DB    │  │  Local Engine    │  │  IPFS/Pinata  │ │
│  │                  │  │                  │  │               │ │
│  │ • floor_price    │  │ • Metadata gen   │  │ • Upload      │ │
│  │ • marketplace    │  │ • Art gen        │  │ • Storage     │ │
│  │ • activities     │  │ • Traits         │  │ • Retrieval   │ │
│  │ • nfts           │  │ • Randomization  │  │               │ │
│  └──────────────────┘  └──────────────────┘  └───────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

## Component Breakdown

### 1. User Interface Layer
- **LumioAI.tsx** - Chat interface
- **AIMetadataUploader.tsx** - Upload UI
- **AIArtGallery.tsx** - Image display
- **AIMetadataBuilder.tsx** - Metadata editor

### 2. Agent Engine Layer
- **enhancedAgentEngine.ts** - Main intelligence
  - Market data queries
  - Portfolio analysis
  - Collection search
  - Metadata generation
  - Art generation
  - Recommendations

### 3. Integration Layer
- **ipfsUploader.ts** - IPFS upload logic
- **localAgentEngine.ts** - Fallback engine
- **useAIActions.ts** - Action system

### 4. Data Layer
- **Supabase Database** - Real-time data
- **Supabase Edge Functions** - IPFS bridge
- **Pinata** - IPFS storage

## Data Flow Examples

### Market Query Flow
```
User: "What's trending?"
  ↓
Pattern Match: "trending"
  ↓
fetchMarketData()
  ↓
Query: floor_price_cache, activities
  ↓
Calculate 24h volumes
  ↓
Format response with actions
  ↓
Display to user
```

### Metadata Generation Flow
```
User: "Generate 100 metadata for Space Cats"
  ↓
Pattern Match: "generate" + "metadata"
  ↓
Parse: count=100, name="Space Cats"
  ↓
generateNFTMetadata()
  ↓
Create 100 JSON objects
  ↓
Return metadata + uploader component
  ↓
User clicks "Upload to IPFS"
  ↓
uploadMetadataFolder()
  ↓
Supabase Edge Function
  ↓
Pinata IPFS
  ↓
Return CID + Base URI
```

