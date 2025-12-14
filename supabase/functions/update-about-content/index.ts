import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-admin-wallet',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const adminWallet = req.headers.get('x-admin-wallet') ?? '';

    // Validate admin
    const { data: isAdmin, error: adminErr } = await supabase
      .rpc('is_platform_admin', { check_wallet: adminWallet.toLowerCase() });

    if (adminErr) {
      console.error('Admin check failed:', adminErr);
      return new Response(JSON.stringify({ error: 'Admin check failed' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!isAdmin) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const action = body.action as 'update' | 'insert' | 'reorder' | 'delete';

    if (!action) {
      return new Response(JSON.stringify({ error: 'Missing action' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'update') {
      const { section_id, updates } = body;
      if (!section_id || !updates) {
        return new Response(JSON.stringify({ error: 'Missing section_id or updates' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data, error } = await supabase
        .from('about_us_content')
        .update(updates)
        .eq('section_id', section_id)
        .select('*')
        .single();

      if (error) {
        console.error('Update error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ success: true, data }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'insert') {
      const { row } = body;
      if (!row) {
        return new Response(JSON.stringify({ error: 'Missing row' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data, error } = await supabase
        .from('about_us_content')
        .insert(row)
        .select('*')
        .single();

      if (error) {
        console.error('Insert error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ success: true, data }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'reorder') {
      const { updates } = body as { updates: Array<{ section_id: string; section_order: number }> };
      if (!updates || !Array.isArray(updates) || updates.length === 0) {
        return new Response(JSON.stringify({ error: 'Missing updates' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const promises = updates.map((u) =>
        supabase.from('about_us_content').update({ section_order: u.section_order }).eq('section_id', u.section_id)
      );
      const results = await Promise.all(promises);
      const hasError = results.find((r) => (r as any).error);
      if (hasError) {
        console.error('Reorder error:', (hasError as any).error);
        return new Response(JSON.stringify({ error: (hasError as any).error.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'delete') {
      const { section_id } = body;
      if (!section_id) {
        return new Response(JSON.stringify({ error: 'Missing section_id' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { error } = await supabase.from('about_us_content').delete().eq('section_id', section_id);
      if (error) {
        console.error('Delete error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Unsupported action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e: unknown) {
    console.error('update-about-content error:', e);
    const errorMessage = e instanceof Error ? e.message : 'Internal error';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
