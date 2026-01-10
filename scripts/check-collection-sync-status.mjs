#!/usr/bin/env node

/**
 * Check Collection Sync Status
 * 
 * Monitors the marketplace_collections table to see sync health
 */

import 'dotenv/config';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

async function query(sql) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
    method: 'POST',
    headers: {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: sql }),
  });

  if (!response.ok) {
    // Fallback: use direct table queries
    return null;
  }

  return await response.json();
}

async function getStats() {
  try {
    // Get counts by type
    const lumioResponse = await fetch(
      `${SUPABASE_URL}/rest/v1/marketplace_collections?collection_type=eq.lumio_factory&select=count`,
      {
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Prefer': 'count=exact',
        },
      }
    );
    const lumioCount = parseInt(lumioResponse.headers.get('content-range')?.split('/')[1] || 0);

    const externalResponse = await fetch(
      `${SUPABASE_URL}/rest/v1/marketplace_collections?collection_type=eq.external&select=count`,
      {
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Prefer': 'count=exact',
        },
      }
    );
    const externalCount = parseInt(externalResponse.headers.get('content-range')?.split('/')[1] || 0);

    const activeResponse = await fetch(
      `${SUPABASE_URL}/rest/v1/marketplace_collections?is_active=eq.true&select=count`,
      {
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Prefer': 'count=exact',
        },
      }
    );
    const activeCount = parseInt(activeResponse.headers.get('content-range')?.split('/')[1] || 0);

    // Get recent collections
    const recentResponse = await fetch(
      `${SUPABASE_URL}/rest/v1/marketplace_collections?select=collection_name,collection_type,is_active,last_synced_at&order=last_synced_at.desc&limit=5`,
      {
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        },
      }
    );
    const recentCollections = await recentResponse.json();

    return {
      lumioCount,
      externalCount,
      activeCount,
      totalCount: lumioCount + externalCount,
      recentCollections,
    };
  } catch (error) {
    console.error('Error fetching stats:', error.message);
    return null;
  }
}

async function main() {
  console.log('📊 Marketplace Collections Sync Status');
  console.log('=' .repeat(60));

  const stats = await getStats();

  if (!stats) {
    console.log('❌ Unable to fetch stats - check your Supabase connection');
    process.exit(1);
  }

  console.log('\n📈 OVERVIEW');
  console.log('-' .repeat(60));
  console.log(`Total Collections:      ${stats.totalCount}`);
  console.log(`  ├─ Lumio Factory:     ${stats.lumioCount}`);
  console.log(`  └─ External Gravity:  ${stats.externalCount}`);
  console.log(`\nActive Collections:     ${stats.activeCount} (floor > 0 & owners > 5)`);
  console.log(`Inactive Collections:   ${stats.totalCount - stats.activeCount}`);

  if (stats.recentCollections && stats.recentCollections.length > 0) {
    console.log('\n🕐 RECENTLY SYNCED');
    console.log('-' .repeat(60));
    stats.recentCollections.forEach((col, i) => {
      const syncTime = new Date(col.last_synced_at);
      const ago = Math.floor((Date.now() - syncTime.getTime()) / 1000 / 60);
      const activeIcon = col.is_active ? '🟢' : '⚪';
      const typeLabel = col.collection_type === 'lumio_factory' ? 'Lumio' : 'External';
      
      console.log(`${i + 1}. ${activeIcon} ${col.collection_name}`);
      console.log(`   ${typeLabel} • Synced ${ago} minutes ago`);
    });
  }

  console.log('\n💡 TIP: Run periodic syncs with:');
  console.log('   node scripts/initial-sync-collections.mjs');
  
  console.log('\n✅ Status check complete!');
}

main().catch(error => {
  console.error('❌ Error:', error);
  process.exit(1);
});
