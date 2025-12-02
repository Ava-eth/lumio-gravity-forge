// Check R2 files 0-10
console.log('Checking R2 metadata files...\n');

for (let i = 0; i <= 10; i++) {
  const url = `https://pub-947c6214c0e141059634442edf3db4bc.r2.dev/${i}.json`;
  const response = await fetch(url);
  
  if (response.ok) {
    const data = await response.json();
    console.log(`✅ ${i}.json EXISTS - Name: ${data.name}`);
  } else {
    console.log(`❌ ${i}.json NOT FOUND (${response.status})`);
  }
}
