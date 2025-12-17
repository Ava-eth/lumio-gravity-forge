// Test R2 upload edge function
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function testUpload() {
  console.log('Testing R2 upload edge function...\n');

  // Create a simple test file
  const testContent = 'Test image content';
  const testFile = new File([testContent], 'test.jpg', { type: 'image/jpeg' });
  
  const formData = new FormData();
  formData.append('files', testFile);
  formData.append('folder', 'test-upload');

  try {
    console.log('Invoking upload-folder-to-r2...');
    const { data, error } = await supabase.functions.invoke('upload-folder-to-r2', {
      body: formData,
    });

    if (error) {
      console.error('\n❌ Error from edge function:');
      console.error('Status:', error.status);
      console.error('Message:', error.message);
      console.error('Context:', error.context);
      console.error('\nFull error object:', JSON.stringify(error, null, 2));
      
      // Try to get more details from error.context
      if (error.context?.body) {
        try {
          const errorBody = JSON.parse(error.context.body);
          console.error('\nParsed error body:', errorBody);
        } catch (e) {
          console.error('\nRaw error body:', error.context.body);
        }
      }
      return;
    }

    if (data?.error) {
      console.error('\n❌ Error in response data:', data.error);
      return;
    }

    console.log('\n✅ Upload successful!');
    console.log('Response:', JSON.stringify(data, null, 2));

  } catch (err) {
    console.error('\n❌ Caught exception:', err);
    console.error('Stack:', err.stack);
  }
}

testUpload();
