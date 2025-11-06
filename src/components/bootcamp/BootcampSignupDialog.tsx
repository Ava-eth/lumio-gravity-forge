import { useState, useEffect } from 'react';
import { useAccount } from 'wagmi';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';

interface BootcampSignupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function BootcampSignupDialog({ open, onOpenChange }: BootcampSignupDialogProps) {
  const { address } = useAccount();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [hasExistingSignup, setHasExistingSignup] = useState(false);
  
  const [formData, setFormData] = useState({
    fullName: '',
    discordLink: '',
    projectName: '',
    collectionAddress: ''
  });

  // Check if user already signed up
  useEffect(() => {
    const checkExistingSignup = async () => {
      if (!address) return;
      
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address.toLowerCase())
        .maybeSingle();
      
      if (!user) return;
      
      const { data: signup } = await supabase
        .from('bootcamp_signups' as any)
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();
      
      if (signup) {
        setHasExistingSignup(true);
        setFormData({
          fullName: (signup as any).full_name,
          discordLink: (signup as any).discord_link || '',
          projectName: (signup as any).project_name,
          collectionAddress: (signup as any).collection_address
        });
      }
    };
    
    if (open) {
      checkExistingSignup();
    }
  }, [address, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!address) {
      toast({
        title: "Wallet Not Connected",
        description: "Please connect your wallet to sign up",
        variant: "destructive"
      });
      return;
    }

    if (!formData.collectionAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
      toast({
        title: "Invalid Collection Address",
        description: "Please enter a valid Ethereum address",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    setVerifying(true);

    try {
      // Get or create user
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address.toLowerCase())
        .maybeSingle();

      if (userError && userError.code !== 'PGRST116') throw userError;

      let userId = user?.id;
      
      if (!userId) {
        const { data: newUser, error: createError } = await supabase
          .from('users')
          .insert({ wallet_address: address.toLowerCase() })
          .select('id')
          .single();
        
        if (createError) throw createError;
        userId = newUser.id;
      }

      // Verify collection ownership
      const { data: ownsCollection, error: verifyError } = await supabase
        .rpc('verify_collection_ownership' as any, {
          p_wallet_address: address.toLowerCase(),
          p_collection_address: formData.collectionAddress.toLowerCase()
        });

      if (verifyError) throw verifyError;

      if (!ownsCollection) {
        toast({
          title: "Collection Not Owned",
          description: "The connected wallet doesn't own this collection. Please verify the collection address.",
          variant: "destructive"
        });
        setVerifying(false);
        setLoading(false);
        return;
      }

      // Insert or update signup
      const signupData = {
        user_id: userId,
        wallet_address: address.toLowerCase(),
        full_name: formData.fullName,
        discord_link: formData.discordLink || null,
        project_name: formData.projectName,
        collection_address: formData.collectionAddress.toLowerCase(),
        is_verified: true,
        verified_at: new Date().toISOString()
      };

      const { error: signupError } = await supabase
        .from('bootcamp_signups' as any)
        .upsert(signupData, { onConflict: 'user_id' });

      if (signupError) throw signupError;

      toast({
        title: "Successfully Signed Up!",
        description: "You're now registered for the bootcamp. Welcome! 🎉",
      });

      setHasExistingSignup(true);
      onOpenChange(false);

    } catch (error: any) {
      console.error('Signup error:', error);
      toast({
        title: "Signup Failed",
        description: error.message || "Failed to sign up for bootcamp",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
      setVerifying(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {hasExistingSignup ? 'Update Bootcamp Registration' : 'Sign Up for Bootcamp'}
          </DialogTitle>
          <DialogDescription>
            {hasExistingSignup 
              ? 'Update your bootcamp registration details'
              : 'Register to participate in our NFT creator bootcamp program'
            }
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="fullName">Full Name *</Label>
            <Input
              id="fullName"
              placeholder="John Doe"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              required
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="discordLink">Discord Username (Optional)</Label>
            <Input
              id="discordLink"
              placeholder="username#1234 or discord.com/invite/..."
              value={formData.discordLink}
              onChange={(e) => setFormData({ ...formData, discordLink: e.target.value })}
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="projectName">Project Name *</Label>
            <Input
              id="projectName"
              placeholder="My NFT Collection"
              value={formData.projectName}
              onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
              required
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="collectionAddress">Collection Address *</Label>
            <Input
              id="collectionAddress"
              placeholder="0x..."
              value={formData.collectionAddress}
              onChange={(e) => setFormData({ ...formData, collectionAddress: e.target.value })}
              required
              disabled={loading}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              We'll verify that your connected wallet owns this collection
            </p>
          </div>

          {verifying && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Verifying collection ownership...</span>
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || !address}
              className="flex-1"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {verifying ? 'Verifying...' : 'Signing Up...'}
                </>
              ) : hasExistingSignup ? (
                'Update Registration'
              ) : (
                'Sign Up'
              )}
            </Button>
          </div>

          {!address && (
            <p className="text-sm text-destructive text-center">
              Please connect your wallet to sign up
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
