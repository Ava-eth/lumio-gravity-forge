import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Upload to IPFS function called');
    
    const PINATA_API_KEY = Deno.env.get('PINATA_API_KEY');
    const PINATA_SECRET = Deno.env.get('PINATA_SECRET');

    if (!PINATA_API_KEY || !PINATA_SECRET) {
      console.error('Pinata credentials not configured');
      return new Response(
        JSON.stringify({ error: 'Pinata credentials not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file');
    const metadata = formData.get('pinataMetadata');

    if (!file) {
      return new Response(
        JSON.stringify({ error: 'No file provided' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Uploading file to Pinata...');

    // Forward the upload to Pinata
    const pinataFormData = new FormData();
    pinataFormData.append('file', file);
    if (metadata) {
      pinataFormData.append('pinataMetadata', metadata);
    }

    const pinataResponse = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: {
        'pinata_api_key': PINATA_API_KEY,
        'pinata_secret_api_key': PINATA_SECRET,
      },
      body: pinataFormData
    });

    if (!pinataResponse.ok) {
      const errorText = await pinataResponse.text();
      console.error('Pinata upload failed:', errorText);
      return new Response(
        JSON.stringify({ error: `Pinata upload failed: ${pinataResponse.statusText}` }),
        { status: pinataResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const result = await pinataResponse.json();
    console.log('Upload successful:', result.IpfsHash);

    return new Response(
      JSON.stringify({
        hash: result.IpfsHash,
        url: `https://ipfs.io/ipfs/${result.IpfsHash}`,
        size: result.PinSize
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in upload-to-ipfs function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
