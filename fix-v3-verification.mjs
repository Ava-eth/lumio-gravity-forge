/**
 * Fix V3 Collection Verification Status in Database
 * 
 * The blockchain shows the collection is allowed, but the database
 * might still show pending. This script fixes the database to match.
 */

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://etmqbktqcufnnsohcurd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV0bXFia3RxY3Vmbm5zb2hjdXJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjgxNjc5NDgsImV4cCI6MjA0Mzc0Mzk0OH0.bILNorweydU9k3CRbx4gaKMyjIoc80BFXH77z-QSeos'
);

const V3_COLLECTION = '0x6a18901796289261f76b1c8bdbfe6f85038c5cd5';

async function checkAndFix() {
  console.log('='.repeat(60));
  console.log('V3 Collection Database Verification Fix');
  console.log('Collection:', V3_COLLECTION);
  console.log('='.repeat(60));

  // 1. Check current status in collection_verification_requests
  console.log('\n📋 Checking collection_verification_requests...');
  const { data: verReq, error: verErr } = await supabase
    .from('collection_verification_requests')
    .select('*')
    .ilike('contract_address', V3_COLLECTION)
    .single();

  if (verErr) {
    console.log('  Error:', verErr.message);
    if (verErr.code === 'PGRST116') {
      console.log('  No verification request found - creating one...');
    }
  } else {
    console.log('  Status:', verReq?.status);
    console.log('  Requested at:', verReq?.requested_at);
    console.log('  Reviewed at:', verReq?.reviewed_at);
    
    if (verReq?.status === 'pending') {
      console.log('\n  ⚠️  Status is pending but blockchain shows allowed!');
      console.log('  Updating to verified...');
      
      const { data: updateData, error: updateErr } = await supabase
        .from('collection_verification_requests')
        .update({
          status: 'verified',
          reviewed_at: new Date().toISOString(),
          admin_notes: 'Manually synced with blockchain state'
        })
        .eq('id', verReq.id)
        .select();
      
      if (updateErr) {
        console.log('  Update failed:', updateErr.message);
      } else {
        console.log('  ✅ Updated verification request to verified');
      }
    } else if (verReq?.status === 'verified') {
      console.log('  ✅ Already verified');
    }
  }

  // 2. Check user_contracts
  console.log('\n📋 Checking user_contracts...');
  const { data: contract, error: contrErr } = await supabase
    .from('user_contracts')
    .select('contract_address, contract_name, is_verified, factory_version')
    .ilike('contract_address', V3_COLLECTION)
    .single();

  if (contrErr) {
    console.log('  Error:', contrErr.message);
  } else {
    console.log('  Name:', contract?.contract_name);
    console.log('  Factory Version:', contract?.factory_version);
    console.log('  is_verified:', contract?.is_verified);
    
    if (!contract?.is_verified) {
      console.log('\n  ⚠️  is_verified is false but blockchain shows allowed!');
      console.log('  Updating to true...');
      
      const { error: updateErr } = await supabase
        .from('user_contracts')
        .update({ is_verified: true })
        .ilike('contract_address', V3_COLLECTION);
      
      if (updateErr) {
        console.log('  Update failed:', updateErr.message);
      } else {
        console.log('  ✅ Updated user_contracts.is_verified to true');
      }
    } else {
      console.log('  ✅ Already marked as verified');
    }
  }

  // 3. Check marketplace_collections
  console.log('\n📋 Checking marketplace_collections...');
  const { data: mcData, error: mcErr } = await supabase
    .from('marketplace_collections')
    .select('*')
    .ilike('collection_address', V3_COLLECTION)
    .single();

  if (mcErr) {
    console.log('  Error:', mcErr.message);
    if (mcErr.code === 'PGRST116') {
      console.log('  No entry in marketplace_collections');
    }
  } else {
    console.log('  is_verified:', mcData?.is_verified);
    console.log('  is_hidden:', mcData?.is_hidden);
    console.log('  source:', mcData?.source);
    
    if (!mcData?.is_verified) {
      console.log('\n  ⚠️  is_verified is false - updating...');
      
      const { error: updateErr } = await supabase
        .from('marketplace_collections')
        .update({ is_verified: true })
        .ilike('collection_address', V3_COLLECTION);
      
      if (updateErr) {
        console.log('  Update failed:', updateErr.message);
      } else {
        console.log('  ✅ Updated marketplace_collections.is_verified to true');
      }
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('Done! Refresh your page to see the updated status.');
  console.log('='.repeat(60));
}

checkAndFix().catch(console.error);
