import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
);

const { data, error } = await supabase
  .from('about_us_content')
  .select('*')
  .eq('section_id', 'list-your-collection')
  .single();

if (error) {
  console.error('Error:', error.message);
  if (error.code === 'PGRST116') {
    console.log('\nSection "list-your-collection" does not exist yet.');
  }
} else {
  console.log('Section found:');
  console.log(JSON.stringify(data, null, 2));
}
