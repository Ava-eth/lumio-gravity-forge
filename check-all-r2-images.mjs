console.log('Checking R2 image files availability...\n');

const totalSupply = 53; // We know from earlier check
const missing = [];
const existing = [];

for (let i = 0; i < Math.min(20, totalSupply); i++) {
  const url = `https://pub-947c6214c0e141059634442edf3db4bc.r2.dev/${i}.png`;
  const response = await fetch(url, { method: 'HEAD' });
  
  if (response.ok) {
    existing.push(i);
  } else {
    missing.push(i);
  }
}

console.log(`✅ Existing images (0-19): ${existing.join(', ')}`);
console.log(`❌ Missing images (0-19): ${missing.join(', ')}`);
console.log(`\nTotal checked: 20, Existing: ${existing.length}, Missing: ${missing.length}`);
