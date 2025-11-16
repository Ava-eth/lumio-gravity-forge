#!/usr/bin/env node

import { readdir, readFile } from 'fs/promises';
import { join } from 'path';

const hooksDir = './src/hooks';
const srcDir = './src';

// Get all hook files
const hookFiles = await readdir(hooksDir);
const hooks = hookFiles
  .filter(f => f.endsWith('.ts') || f.endsWith('.tsx'))
  .map(f => f.replace(/\.(ts|tsx)$/, ''));

console.log(`\n📊 Analyzing ${hooks.length} hooks...\n`);

const results = {
  used: [],
  unused: [],
  lowUsage: []
};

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

for (const hook of hooks) {
  let usageCount = 0;
  const usedIn = [];
  
  // Convert hook filename to possible import names
  // e.g., useWallet.ts -> useWallet, use-toast.ts -> useToast
  const hookName = hook.includes('-') 
    ? hook.split('-').map((part, i) => i === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)).join('')
    : hook;
  
  for (const file of allFiles) {
    // Skip the hook file itself
    if (file.includes(`/hooks/${hook}.`)) continue;
    
    try {
      const content = await readFile(file, 'utf-8');
      
      // Check for imports like: import { hookName } from, import hookName from, etc.
      const importPatterns = [
        new RegExp(`import\\s+{[^}]*\\b${hookName}\\b[^}]*}\\s+from\\s+['"]@/hooks/${hook}['"]`),
        new RegExp(`import\\s+{[^}]*\\b${hookName}\\b[^}]*}\\s+from\\s+['"].*hooks/${hook}['"]`),
        new RegExp(`import\\s+${hookName}\\s+from\\s+['"]@/hooks/${hook}['"]`),
        new RegExp(`import\\s+${hookName}\\s+from\\s+['"].*hooks/${hook}['"]`),
        // Also check for usage in the file
        new RegExp(`\\b${hookName}\\s*\\(`),
      ];
      
      const hasImportOrUsage = importPatterns.some(pattern => pattern.test(content));
      
      if (hasImportOrUsage) {
        usageCount++;
        usedIn.push(file.replace('./src/', ''));
      }
    } catch (err) {
      // Skip files that can't be read
    }
  }
  
  if (usageCount === 0) {
    results.unused.push({ hook, hookName });
  } else if (usageCount <= 2) {
    results.lowUsage.push({ hook, hookName, usageCount, usedIn });
  } else {
    results.used.push({ hook, hookName, usageCount });
  }
}

// Sort by usage count
results.used.sort((a, b) => b.usageCount - a.usageCount);
results.lowUsage.sort((a, b) => a.usageCount - b.usageCount);

console.log('🔴 UNUSED HOOKS (can be deleted):');
console.log('─────────────────────────────────────');
if (results.unused.length === 0) {
  console.log('✅ No unused hooks found!');
} else {
  results.unused.forEach(({ hook, hookName }) => {
    console.log(`❌ ${hook} (${hookName})`);
  });
}

console.log('\n🟡 LOW USAGE HOOKS (used 1-2 times - review):');
console.log('─────────────────────────────────────');
if (results.lowUsage.length === 0) {
  console.log('✅ No low-usage hooks found!');
} else {
  results.lowUsage.forEach(({ hook, hookName, usageCount, usedIn }) => {
    console.log(`⚠️  ${hook} (${hookName}) - ${usageCount} usage(s)`);
    usedIn.forEach(file => console.log(`    └─ ${file}`));
  });
}

console.log('\n🟢 WELL-USED HOOKS (top 10):');
console.log('─────────────────────────────────────');
results.used.slice(0, 10).forEach(({ hook, hookName, usageCount }) => {
  console.log(`✅ ${hook} (${hookName}) - ${usageCount} usages`);
});

console.log('\n📈 SUMMARY:');
console.log('─────────────────────────────────────');
console.log(`Total hooks: ${hooks.length}`);
console.log(`Unused: ${results.unused.length}`);
console.log(`Low usage (1-2): ${results.lowUsage.length}`);
console.log(`Well used (3+): ${results.used.length}`);
console.log(`\nPotential cleanup: ${results.unused.length + results.lowUsage.length} hooks\n`);

// Save detailed report
const report = {
  timestamp: new Date().toISOString(),
  unused: results.unused,
  lowUsage: results.lowUsage,
  used: results.used
};

await import('fs').then(fs => 
  fs.promises.writeFile('./unused-hooks-report.json', JSON.stringify(report, null, 2))
);

console.log('📄 Detailed report saved to: unused-hooks-report.json\n');
