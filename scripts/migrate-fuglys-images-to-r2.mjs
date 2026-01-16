/**
 * Migrate Fuglys NFT images from ipfs.fuglys.art to R2 storage
 * 
 * This script:
 * 1. Fetches all Fuglys NFTs from nft_metadata
 * 2. Downloads each image from ipfs.fuglys.art
 * 3. Uploads to R2 via Supabase edge function
 * 4. Updates nft_metadata with new R2 URLs
 * 
 * Usage: node scripts/migrate-fuglys-images-to-r2.mjs
 */

import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Supabase client
const SUPABASE_URL = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const FUGLYS_ADDRESS = '0x34018c5538c148166d106fd702526cd255081480';
const DELAY_MS = 1000; // Delay between uploads (their server is slow)

// Helper to sleep
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Download image using PowerShell (more reliable for this server)
import { execSync } from 'child_process';

async function downloadImage(url, tokenId) {
  const tempFile = path.join(__dirname, `temp-fuglys-${tokenId}.png`);
  
  try {
    // Clean up any existing temp file first
    if (fs.existsSync(tempFile)) {
      fs.unlinkSync(tempFile);
    }
    
    // Use PowerShell for more reliable download
    // Ignore errors - the server often closes connection early but file may still be downloaded
    const psCommand = `Invoke-WebRequest -Uri '${url}' -OutFile '${tempFile}' -UseBasicParsing -TimeoutSec 60`;
    try {
      execSync(`powershell -Command "${psCommand}"`, { stdio: 'pipe' });
    } catch (e) {
      // Ignore - file may still have been downloaded
    }
    
    // Check if file exists and has content
    if (!fs.existsSync(tempFile)) {
      throw new Error('File not downloaded');
    }
    
    const buffer = fs.readFileSync(tempFile);
    
    // Clean up temp file
    fs.unlinkSync(tempFile);
    
    // Check minimum size (should be at least a few KB for a valid image)
    if (buffer.length < 1000) {
      throw new Error(`File too small: ${buffer.length} bytes`);
    }
    
    // Verify it's a valid PNG (check magic bytes)
    const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47;
    if (!isPng) {
      throw new Error('Invalid PNG header');
    }
    
    console.log(`  ✓ Downloaded ${buffer.length} bytes`);
    return buffer;
  } catch (error) {
    // Clean up temp file on error
    if (fs.existsSync(tempFile)) {
      fs.unlinkSync(tempFile);
    }
    console.error(`  ❌ Download failed: ${error.message}`);
    return null;
  }
}

// Upload image to R2 via Supabase edge function
async function uploadToR2(imageBuffer, filename) {
  try {
    // Create a File-like Blob for FormData
    const blob = new Blob([imageBuffer], { type: 'image/png' });
    
    // Create FormData with preserveFilename=true for clean URLs
    const formData = new FormData();
    formData.append('file', blob, filename);
    formData.append('folder', 'fuglys');
    formData.append('preserveFilename', 'true');
    
    // Call the edge function directly with fetch
    const response = await fetch(`${SUPABASE_URL}/functions/v1/upload-to-r2`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: formData
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }
    
    const data = await response.json();
    return data?.url || data?.publicUrl;
  } catch (error) {
    console.error(`  ❌ R2 upload failed: ${error.message}`);
    return null;
  }
}

// Update nft_metadata with new image URL
async function updateMetadata(collectionAddress, tokenId, newImageUrl) {
  const { error } = await supabase
    .from('nft_metadata')
    .update({ 
      image_url: newImageUrl,
      updated_at: new Date().toISOString()
    })
    .eq('collection_address', collectionAddress)
    .eq('token_id', tokenId);
    
  if (error) {
    console.error(`  ❌ DB update failed: ${error.message}`);
    return false;
  }
  return true;
}

async function main() {
  console.log('🎨 Fuglys Image Migration to R2\n');
  console.log(`Collection: ${FUGLYS_ADDRESS}\n`);
  
  // Fetch all Fuglys NFTs
  console.log('📋 Fetching Fuglys NFTs from database...');
  const { data: nfts, error } = await supabase
    .from('nft_metadata')
    .select('token_id, image_url, name')
    .eq('collection_address', FUGLYS_ADDRESS)
    .order('token_id', { ascending: true });
    
  if (error) {
    console.error('❌ Failed to fetch NFTs:', error);
    process.exit(1);
  }
  
  console.log(`✅ Found ${nfts.length} Fuglys NFTs\n`);
  
  // Track progress
  let success = 0;
  let failed = 0;
  let skipped = 0;
  
  // Process each NFT
  for (let i = 0; i < nfts.length; i++) {
    const nft = nfts[i];
    const progress = `[${i + 1}/${nfts.length}]`;
    
    // Skip if already migrated to R2
    if (nft.image_url?.includes('r2.lumio.markets') || nft.image_url?.includes('pub-')) {
      console.log(`${progress} Token #${nft.token_id}: Already on R2, skipping`);
      skipped++;
      continue;
    }
    
    console.log(`${progress} Token #${nft.token_id}: ${nft.name || 'Fuglys'}`);
    
    // Extract original image filename from URL
    const originalUrl = nft.image_url;
    const urlParts = originalUrl?.split('/');
    const originalFilename = urlParts?.[urlParts.length - 1] || `${nft.token_id}.png`;
    
    // Download image
    console.log(`  📥 Downloading from ${originalUrl?.substring(0, 50)}...`);
    const imageBuffer = await downloadImage(originalUrl, nft.token_id);
    
    if (!imageBuffer) {
      failed++;
      continue;
    }
    
    console.log(`  📤 Uploading to R2 as fuglys/${originalFilename}...`);
    const r2Url = await uploadToR2(imageBuffer, originalFilename);
    
    if (!r2Url) {
      failed++;
      continue;
    }
    
    console.log(`  💾 Updating database with new URL...`);
    const updated = await updateMetadata(FUGLYS_ADDRESS, nft.token_id, r2Url);
    
    if (updated) {
      console.log(`  ✅ Done! New URL: ${r2Url}`);
      success++;
    } else {
      failed++;
    }
    
    // Rate limiting delay
    if (i < nfts.length - 1) {
      await sleep(DELAY_MS);
    }
  }
  
  // Summary
  console.log('\n' + '='.repeat(50));
  console.log('📊 Migration Summary');
  console.log('='.repeat(50));
  console.log(`✅ Success: ${success}`);
  console.log(`⏭️  Skipped (already on R2): ${skipped}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`📦 Total: ${nfts.length}`);
}

main().catch(console.error);
