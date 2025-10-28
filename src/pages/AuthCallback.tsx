import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';

export default function AuthCallback() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        // Retrieve wallet address from localStorage
        const walletAddress = localStorage.getItem('discord_oauth_wallet');
        
        if (!walletAddress) {
          throw new Error('Wallet address not found. Please try connecting again from your profile.');
        }

        const { data: { user }, error: userError } = await supabase.auth.getUser();
        
        if (userError) throw userError;
        if (!user) throw new Error('No user found');

        // Try to find Discord identity from the user or fetch identities explicitly
        let discordIdentity = user.identities?.find((identity) => identity.provider === 'discord');
        if (!discordIdentity) {
          const { data: identitiesData } = await supabase.auth.getUserIdentities();
          discordIdentity = identitiesData?.identities?.find((i) => i.provider === 'discord');
        }

        if (discordIdentity) {
          const di: any = discordIdentity.identity_data || {};
          const discordId = di?.id ?? di?.user_id ?? di?.sub ?? null;

          const baseName = di?.global_name ?? di?.username ?? di?.user_name ?? di?.name ?? null;
          const discriminator = di?.discriminator;

          const formattedUsername = baseName
            ? discriminator && discriminator !== '0'
              ? `${baseName}#${discriminator}`
              : baseName
            : 'Discord User';

          const { data: updatedRows, error: updateError } = await supabase
            .from('users')
            .update({
              discord_id: discordId,
              discord_username: formattedUsername,
              updated_at: new Date().toISOString(),
            })
            .ilike('wallet_address', walletAddress)
            .select('id');

          if (updateError) throw updateError;
          if (!updatedRows || updatedRows.length === 0) {
            throw new Error('No matching user profile found for this wallet address.');
          }

          // Clear localStorage
          localStorage.removeItem('discord_oauth_wallet');

          // Invalidate user data queries to refetch with Discord data
          queryClient.invalidateQueries({ queryKey: ['secure-user-data', walletAddress] });
          queryClient.invalidateQueries({ queryKey: ['userVerification', walletAddress] });

          setStatus('success');
          toast.success(`Discord connected: ${formattedUsername}`);

          setTimeout(() => {
            navigate(`/profile/${walletAddress}`);
          }, 1500);
        } else {
          throw new Error('Discord identity not found');
        }
      } catch (error) {
        console.error('Auth callback error:', error);
        setStatus('error');
        toast.error(error instanceof Error ? error.message : 'Failed to connect Discord account');
        
        // Clear localStorage on error
        localStorage.removeItem('discord_oauth_wallet');
        
        setTimeout(() => {
          const walletAddress = localStorage.getItem('discord_oauth_wallet');
          if (walletAddress) {
            navigate(`/profile/${walletAddress}`);
          } else {
            navigate('/');
          }
        }, 2000);
      }
    };

    handleAuthCallback();
  }, [navigate, searchParams, queryClient]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-4">
        {status === 'processing' && (
          <>
            <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto" />
            <p className="text-lg text-muted-foreground">Connecting Discord account...</p>
          </>
        )}
        {status === 'success' && (
          <>
            <div className="w-12 h-12 rounded-full bg-green-500/20 flex items-center justify-center mx-auto">
              <svg className="w-6 h-6 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-lg text-foreground">Discord connected successfully!</p>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center mx-auto">
              <svg className="w-6 h-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <p className="text-lg text-destructive">Connection failed</p>
          </>
        )}
      </div>
    </div>
  );
}
