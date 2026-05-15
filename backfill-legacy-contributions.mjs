#!/usr/bin/env node
/**
 * Backfill Legacy Launchpad Contributions
 * 
 * Fetches all historical ContributionMade events from the legacy launchpad contract
 * on Gravity chain and syncs them to Supabase launchpad_contributions table.
 * 
 * Usage:
 *   node backfill-legacy-contributions.mjs [--from-block 0] [--to-block latest]
 * 
 * Environment:
 *   VITE_SUPABASE_URL     - Supabase project URL
 *   VITE_SUPABASE_ANON_KEY - Supabase anonymous key (or use service role)
 *   VITE_GRAVITY_LAUNCHPAD_LEGACY_ADDRESS - Legacy launchpad address (default: 0xB112052cD8dFD98BC11beA0BF42f1edf1dA08225)
 */

import { createClient } from '@supabase/supabase-js';
import { createPublicClient, http, formatEther } from 'viem';
import { gravity } from 'viem/chains';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local', override: true });
dotenv.config({ path: '.env', override: false });

// ─────────────────────────────────────────────────────────────────
// Config
// ─────────────────────────────────────────────────────────────────

const LEGACY_LAUNCHPAD_ADDRESS = (process.env.VITE_GRAVITY_LAUNCHPAD_LEGACY_ADDRESS || '0xB112052cD8dFD98BC11beA0BF42f1edf1dA08225').toLowerCase();
const GRAVITY_RPC = 'https://rpc.gravity.xyz';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ Missing Supabase credentials in environment');
  console.error(`   VITE_SUPABASE_URL: ${SUPABASE_URL ? '✓' : '✗'}`);
  console.error(`   SUPABASE_SERVICE_ROLE_KEY: ${process.env.SUPABASE_SERVICE_ROLE_KEY ? '✓' : '✗'}`);
  console.error(`   SUPABASE_SERVICE_KEY: ${process.env.SUPABASE_SERVICE_KEY ? '✓' : '✗'}`);
  console.error(`   VITE_SUPABASE_SERVICE_ROLE_KEY: ${process.env.VITE_SUPABASE_SERVICE_ROLE_KEY ? '✓' : '✗'}`);
  process.exit(1);
}

// Minimal ABI for ContributionMade event
const CONTRIBUTION_EVENT_ABI = [
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'contributor', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
      { indexed: false, name: 'totalRaised', type: 'uint256' },
    ],
    name: 'ContributionMade',
    type: 'event',
  },
];

// ─────────────────────────────────────────────────────────────────
// Initialize Clients
// ─────────────────────────────────────────────────────────────────

const publicClient = createPublicClient({
  chain: gravity,
  transport: http(GRAVITY_RPC),
});

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// ─────────────────────────────────────────────────────────────────
// Utilities
// ─────────────────────────────────────────────────────────────────

const log = {
  info: (msg) => console.log(`ℹ️  ${msg}`),
  success: (msg) => console.log(`✅ ${msg}`),
  warn: (msg) => console.warn(`⚠️  ${msg}`),
  error: (msg) => console.error(`❌ ${msg}`),
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Parse command line arguments
 */
function parseArgs() {
  let fromBlock = 0;
  let toBlock = 'latest';
  let projectId = null;

  for (let i = 0; i < process.argv.length; i++) {
    if (process.argv[i] === '--from-block' && i + 1 < process.argv.length) {
      fromBlock = parseInt(process.argv[i + 1]);
    }
    if (process.argv[i] === '--to-block' && i + 1 < process.argv.length) {
      toBlock = process.argv[i + 1] === 'latest' ? 'latest' : parseInt(process.argv[i + 1]);
    }
    if (process.argv[i] === '--project-id' && i + 1 < process.argv.length) {
      projectId = parseInt(process.argv[i + 1]);
    }
  }

  return { fromBlock, toBlock, projectId };
}

// ─────────────────────────────────────────────────────────────────
// Main Logic
// ─────────────────────────────────────────────────────────────────

async function main() {
  const args = parseArgs();

  log.info(`Starting legacy contribution backfill...`);
  log.info(`Legacy Launchpad: ${LEGACY_LAUNCHPAD_ADDRESS}`);
  log.info(`Gravity RPC: ${GRAVITY_RPC}`);
  log.info(`Block range: ${args.fromBlock} → ${args.toBlock}`);
  if (args.projectId !== null) {
    log.info(`Project filter: #${args.projectId} only`);
  }

  try {
    // ─── Fetch Events ────────────────────────────────────────
    log.info('Fetching ContributionMade events...');

    const events = await publicClient.getLogs({
      address: LEGACY_LAUNCHPAD_ADDRESS,
      event: CONTRIBUTION_EVENT_ABI[0],
      fromBlock: BigInt(args.fromBlock),
      toBlock: args.toBlock === 'latest' ? 'latest' : BigInt(args.toBlock),
    });

    if (events.length === 0) {
      log.warn('No events found in the specified block range');
      return;
    }

    log.success(`Found ${events.length} contribution event(s)`);

    // Filter by projectId if specified
    let filteredEvents = events;
    if (args.projectId !== null) {
      filteredEvents = events.filter(e => Number(e.args.projectId) === args.projectId);
      log.info(`Filtered to ${filteredEvents.length} event(s) for project #${args.projectId}`);
    }

    if (filteredEvents.length === 0) {
      log.warn('No events match the filter');
      return;
    }

    // ─── Process Events ──────────────────────────────────────
    let successCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    for (let i = 0; i < filteredEvents.length; i++) {
      const event = filteredEvents[i];
      const { projectId, contributor, amount, totalRaised } = event.args;

      log.info(`[${i + 1}/${filteredEvents.length}] Processing project #${projectId} contribution from ${contributor}`);

      try {
        // ─── Step 1: Find or create project record ──────────
        const { data: projectRow, error: projectError } = await supabase
          .from('launchpad_projects')
          .select('id, raised_amount, updated_at')
          .eq('chain_project_id', Number(projectId))
          .single();

        if (projectError && projectError.code !== 'PGRST116') {
          // PGRST116 = no rows found
          throw new Error(`Project lookup failed: ${projectError.message}`);
        }

        if (!projectRow) {
          log.warn(`  → Project #${projectId} not found in DB; skipping`);
          skippedCount++;
          continue;
        }

        // Update raised_amount if on-chain amount is newer
        const onChainRaisedG = Number(formatEther(totalRaised));
        if (onChainRaisedG > (projectRow.raised_amount || 0)) {
          const { error: updateError } = await supabase
            .from('launchpad_projects')
            .update({
              raised_amount: onChainRaisedG,
              updated_at: new Date().toISOString(),
            })
            .eq('id', projectRow.id)
            .select();

          if (updateError) {
            log.warn(`  → Failed to update raised_amount: ${updateError.message}`);
          }
        }

        // ─── Step 2: Upsert contribution record ──────────────
        if (!projectRow) {
          log.warn(`  → Cannot sync contribution: project #${projectId} not in DB`);
          errorCount++;
          continue;
        }

        const contribAmountG = Number(formatEther(amount));
        const { error: contribError } = await supabase
          .from('launchpad_contributions')
          .upsert(
            {
              project_id: projectRow.id,
              contributor_wallet: contributor.toLowerCase(),
              amount: contribAmountG,
              tokens_allocated: 0,
              // tx_hash can be populated later if needed
            },
            {
              onConflict: 'project_id,contributor_wallet',
            }
          );

        if (contribError) {
          throw new Error(`Contribution upsert failed: ${contribError.message}`);
        }

        log.success(
          `  → Synced ${contribAmountG} G from ${contributor.slice(0, 10)}... for project #${projectId}`
        );
        successCount++;
      } catch (err) {
        log.error(`  → Error: ${err.message}`);
        errorCount++;
      }

      // Small delay to avoid rate limiting
      if (i < filteredEvents.length - 1) {
        await sleep(100);
      }
    }

    // ─── Summary ─────────────────────────────────────────────
    console.log('\n' + '='.repeat(60));
    console.log('Backfill Summary:');
    console.log(`  ✅ Synced: ${successCount} contribution(s)`);
    console.log(`  ⚠️  Skipped: ${skippedCount}`);
    console.log(`  ❌ Errors: ${errorCount}`);
    console.log('='.repeat(60));

    if (errorCount === 0) {
      log.success('Backfill completed successfully!');
      process.exit(0);
    } else {
      log.warn(`Backfill completed with ${errorCount} error(s)`);
      process.exit(1);
    }
  } catch (err) {
    log.error(`Fatal error: ${err.message}`);
    console.error(err);
    process.exit(1);
  }
}

// ─────────────────────────────────────────────────────────────────
// Run
// ─────────────────────────────────────────────────────────────────

main().catch((err) => {
  log.error(`Unhandled error: ${err.message}`);
  console.error(err);
  process.exit(1);
});
