import { createClient } from '@supabase/supabase-js';

// Mock Supabase client that simulates database operations
// This will work until you connect your actual Supabase project
const createMockClient = () => ({
  from: (table: string) => ({
    select: (columns?: string) => ({
      eq: (column: string, value: any) => ({
        single: () => Promise.resolve({ data: null, error: { code: 'PGRST116' } }),
      }),
      order: (column: string, options?: any) => Promise.resolve({ data: [], error: null }),
    }),
    insert: (data: any) => ({
      select: () => ({
        single: () => Promise.resolve({ 
          data: { 
            id: `mock-${Date.now()}`, 
            ...data[0],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }, 
          error: null 
        }),
      }),
    }),
    update: (data: any) => ({
      eq: (column: string, value: any) => Promise.resolve({ data: { ...data }, error: null }),
    }),
  }),
  storage: {
    from: (bucket: string) => ({
      upload: (path: string, file: File) => Promise.resolve({ 
        data: { path }, 
        error: null 
      }),
      getPublicUrl: (path: string) => ({ 
        data: { publicUrl: `https://placeholder.supabase.co/storage/v1/object/public/${bucket}/${path}` } 
      }),
    }),
  },
});

// Try to use real Supabase if configured, otherwise use mock
let supabase: any;

try {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  
  if (supabaseUrl && supabaseAnonKey && supabaseUrl !== 'https://placeholder.supabase.co') {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
  } else {
    // Use mock client for development
    supabase = createMockClient();
    console.log('Using mock Supabase client for development');
  }
} catch (error) {
  supabase = createMockClient();
  console.log('Using mock Supabase client for development');
}

export { supabase };