#!/usr/bin/env node

import { readdir, readFile } from 'fs/promises';
import { join } from 'path';

const srcDir = './src';
const migrationsDir = './supabase/migrations';

console.log('\n📊 Analyzing Database Table Usage...\n');

// Get all migration files to extract table names
const migrationFiles = await readdir(migrationsDir);
const tables = new Set();

// Extract table names from migrations
for (const file of migrationFiles) {
  if (!file.endsWith('.sql')) continue;
  
  const content = await readFile(join(migrationsDir, file), 'utf-8');
  
  // Match CREATE TABLE statements
  const createTableMatches = content.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?["']?(\w+)["']?/gi);
  for (const match of createTableMatches) {
    tables.add(match[1].toLowerCase());
  }
}

console.log(`Found ${tables.size} database tables from migrations\n`);

// Recursive function to get all files
async function getAllFiles(dir, files = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory() && !entry.name.includes('node_modules')) {
      await getAllFiles(fullPath, files);
    } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))) {
      files.push(fullPath);
    }
  }
  return files;
}

const allFiles = await getAllFiles(srcDir);
const tableUsage = new Map();

// Initialize all tables
for (const table of tables) {
  tableUsage.set(table, { count: 0, files: [] });
}

// Search for table usage in code
for (const file of allFiles) {
  try {
    const content = await readFile(file, 'utf-8');
    
    for (const table of tables) {
      // Look for .from('table'), .table, "table", etc.
      const patterns = [
        new RegExp(`\\.from\\s*\\(\\s*['"\`]${table}['"\`]\\s*\\)`, 'g'),
        new RegExp(`\\.table\\s*\\(\\s*['"\`]${table}['"\`]\\s*\\)`, 'g'),
        new RegExp(`\\btable:\\s*['"\`]${table}['"\`]`, 'g'),
        new RegExp(`['"\`]${table}['"\`]\\s*\\)`, 'g'),
      ];
      
      const hasUsage = patterns.some(pattern => pattern.test(content));
      
      if (hasUsage) {
        const usage = tableUsage.get(table);
        usage.count++;
        usage.files.push(file.replace('./src/', ''));
      }
    }
  } catch (err) {
    // Skip files that can't be read
  }
}

// Sort tables by usage
const sortedTables = Array.from(tableUsage.entries())
  .sort((a, b) => a[1].count - b[1].count);

const unused = sortedTables.filter(([_, { count }]) => count === 0);
const lowUsage = sortedTables.filter(([_, { count }]) => count > 0 && count <= 3);
const wellUsed = sortedTables.filter(([_, { count }]) => count > 3);

console.log('🔴 UNUSED DATABASE TABLES (can potentially be dropped):');
console.log('─────────────────────────────────────');
if (unused.length === 0) {
  console.log('✅ All tables are being used!');
} else {
  unused.forEach(([table]) => {
    console.log(`❌ ${table}`);
  });
}

console.log('\n🟡 LOW USAGE TABLES (1-3 references - review):');
console.log('─────────────────────────────────────');
if (lowUsage.length === 0) {
  console.log('✅ No low-usage tables found!');
} else {
  lowUsage.forEach(([table, { count, files }]) => {
    console.log(`⚠️  ${table} - ${count} reference(s)`);
    files.slice(0, 3).forEach(file => console.log(`    └─ ${file}`));
  });
}

console.log('\n🟢 WELL-USED TABLES (top 15):');
console.log('─────────────────────────────────────');
wellUsed
  .sort((a, b) => b[1].count - a[1].count)
  .slice(0, 15)
  .forEach(([table, { count }]) => {
    console.log(`✅ ${table} - ${count} references`);
  });

console.log('\n📈 SUMMARY:');
console.log('─────────────────────────────────────');
console.log(`Total tables: ${tables.size}`);
console.log(`Unused: ${unused.length}`);
console.log(`Low usage (1-3): ${lowUsage.length}`);
console.log(`Well used (4+): ${wellUsed.length}`);
console.log(`\nPotential cleanup: ${unused.length + lowUsage.length} tables\n`);

// Save detailed report
const report = {
  timestamp: new Date().toISOString(),
  unused: unused.map(([table]) => table),
  lowUsage: Object.fromEntries(lowUsage),
  wellUsed: Object.fromEntries(wellUsed)
};

await import('fs').then(fs => 
  fs.promises.writeFile('./unused-tables-report.json', JSON.stringify(report, null, 2))
);

console.log('📄 Detailed report saved to: unused-tables-report.json\n');
