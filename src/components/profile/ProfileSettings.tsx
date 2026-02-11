import { useState, useEffect, useRef } from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Settings, Link2, Unlink, Upload, Loader2, ImageIcon, User, Image, Share2, LinkIcon } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
interface ProfileSettingsProps {
  profileUser: any;
  onUpdateProfile: (data: any) => void;
}

export function ProfileSettings({ profileUser, onUpdateProfile }: ProfileSettingsProps) {
  const queryClient = useQueryClient();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [editForm, setEditForm] = useState({
    display_name: profileUser?.display_name || '',
    bio: profileUser?.bio || '',
    avatar_url: profileUser?.avatar_url || '',
    banner_url: profileUser?.banner_url || '',
    website_url: profileUser?.website_url || '',
    twitter_url: profileUser?.twitter_url || '',
    instagram_url: profileUser?.instagram_url || '',
  });
  const [discordConnected, setDiscordConnected] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  // Only sync form when profileUser initially loads or Discord status changes
  // Don't reset form on every profileUser update (which happens after save)
  useEffect(() => {
    console.log('ProfileSettings: profileUser updated:', {
      discord_username: profileUser?.discord_username,
      discord_id: profileUser?.discord_id
    });
    
    const username = profileUser?.discord_username || null;
    setDiscordConnected(username);
    
    // Only update form if there are no unsaved changes
    if (!hasUnsavedChanges) {
      setEditForm({
        display_name: profileUser?.display_name || '',
        bio: profileUser?.bio || '',
        avatar_url: profileUser?.avatar_url || '',
        banner_url: profileUser?.banner_url || '',
        website_url: profileUser?.website_url || '',
        twitter_url: profileUser?.twitter_url || '',
        instagram_url: profileUser?.instagram_url || '',
      });
    }
  }, [profileUser?.id, profileUser?.discord_username, profileUser?.discord_id]); // Only trigger on ID or Discord changes

  const handleSave = async () => {
    console.log('💾 Save button clicked');
    console.log('📋 Edit form data:', editForm);
    console.log('👤 Profile user:', profileUser);
    
    await onUpdateProfile(editForm);
    
    // Reset unsaved changes flag after successful save
    setHasUnsavedChanges(false);
  };

  const handleFormChange = (field: string, value: string) => {
    setEditForm(prev => ({ ...prev, [field]: value }));
    setHasUnsavedChanges(true);
  };

  const handleImageUpload = async (file: File, type: 'avatar' | 'banner') => {
    const setUploading = type === 'avatar' ? setUploadingAvatar : setUploadingBanner;
    const field = type === 'avatar' ? 'avatar_url' : 'banner_url';
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }
    
    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }
    
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', type === 'avatar' ? 'avatars' : 'banners');
      
      const { data, error } = await supabase.functions.invoke('upload-to-r2', {
        body: formData,
      });
      
      if (error) throw error;
      
      handleFormChange(field, data.url);
      toast.success(`${type === 'avatar' ? 'Avatar' : 'Banner'} uploaded successfully`);
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(`Failed to upload ${type}. Please try again.`);
    } finally {
      setUploading(false);
    }
  };

  const handleDiscordConnect = async () => {
    try {
      // Store wallet address in localStorage for retrieval after OAuth callback (normalized to lowercase)
      localStorage.setItem('discord_oauth_wallet', profileUser.wallet_address.toLowerCase());
      
      const redirectUrl = `${window.location.origin}/auth/callback`;
      
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'discord',
        options: {
          redirectTo: redirectUrl,
          scopes: 'identify'
        }
      });

      if (error) throw error;
    } catch (error) {
      console.error('Discord OAuth error:', error);
      toast.error("Failed to connect Discord. Please try again.");
    }
  };

  const handleDiscordDisconnect = async () => {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user?.user) return;

      const { error } = await supabase
        .from('users')
        .update({ 
          discord_username: null,
          discord_id: null 
        })
        .eq('wallet_address', profileUser?.wallet_address);

      if (error) throw error;

      setDiscordConnected(null);
      
      // Invalidate all relevant queries to refetch user data
      queryClient.invalidateQueries({ queryKey: ['user-data'] }); // Invalidate all user-data queries
      queryClient.invalidateQueries({ queryKey: ['secure-user-data', profileUser?.wallet_address] });
      queryClient.invalidateQueries({ queryKey: ['userVerification', profileUser?.wallet_address] });
      
      toast.success("Discord account disconnected");
    } catch (error) {
      console.error('Discord disconnect error:', error);
      toast.error("Failed to disconnect Discord. Please try again.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Settings className="w-6 h-6 text-primary" />
        <h2 className="text-2xl font-bold">Profile Settings</h2>
      </div>
      
      <Accordion type="multiple" defaultValue={[]} className="space-y-4">
        <AccordionItem value="basic-info" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              <span>Basic Information</span>
            </div>
          </AccordionTrigger>
          <AccordionContent className="space-y-4 pb-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="display-name">Display Name</Label>
                <Input
                  id="display-name"
                  value={editForm.display_name}
                  onChange={(e) => handleFormChange('display_name', e.target.value)}
                  placeholder="Your display name"
                />
                <p className="text-xs text-muted-foreground">
                  Your custom display name. This is shown separately from your .g domain.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="website">Website</Label>
                <Input
                  id="website"
                  type="url"
                  value={editForm.website_url}
                  onChange={(e) => handleFormChange('website_url', e.target.value)}
                  placeholder="https://yourwebsite.com"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                value={editForm.bio}
                onChange={(e) => handleFormChange('bio', e.target.value)}
                placeholder="Tell us about yourself"
                rows={3}
              />
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="images" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline">
            <div className="flex items-center gap-2">
              <Image className="h-5 w-5 text-primary" />
              <span>Images</span>
            </div>
          </AccordionTrigger>
          <AccordionContent className="space-y-6 pb-4">
            <div className="space-y-3">
              <Label>Avatar Image</Label>
              <div className="flex gap-3 items-start">
                {editForm.avatar_url && (
                  <div className="w-16 h-16 rounded-full overflow-hidden border border-border flex-shrink-0">
                    <img src={editForm.avatar_url} alt="Avatar preview" className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="flex-1 space-y-2">
                  <div className="flex gap-2">
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageUpload(file, 'avatar');
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={uploadingAvatar}
                      className="gap-2"
                    >
                      {uploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      Upload Image
                    </Button>
                  </div>
                  <Input
                    id="avatar"
                    type="url"
                    value={editForm.avatar_url}
                    onChange={(e) => handleFormChange('avatar_url', e.target.value)}
                    placeholder="Or paste image URL"
                    className="text-sm"
                  />
                </div>
              </div>
            </div>
            
            <div className="space-y-3">
              <Label>Banner Image</Label>
              <div className="space-y-2">
                {editForm.banner_url && (
                  <div className="w-full h-24 rounded-lg overflow-hidden border border-border">
                    <img src={editForm.banner_url} alt="Banner preview" className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    ref={bannerInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleImageUpload(file, 'banner');
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => bannerInputRef.current?.click()}
                    disabled={uploadingBanner}
                    className="gap-2"
                  >
                    {uploadingBanner ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    Upload Image
                  </Button>
                </div>
                <Input
                  id="banner"
                  type="url"
                  value={editForm.banner_url}
                  onChange={(e) => handleFormChange('banner_url', e.target.value)}
                  placeholder="Or paste image URL"
                  className="text-sm"
                />
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="social-links" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline">
            <div className="flex items-center gap-2">
              <Share2 className="h-5 w-5 text-primary" />
              <span>Social Links</span>
            </div>
          </AccordionTrigger>
          <AccordionContent className="space-y-4 pb-4">
            <div className="space-y-2">
              <Label htmlFor="twitter">Twitter</Label>
              <Input
                id="twitter"
                type="url"
                value={editForm.twitter_url}
                onChange={(e) => handleFormChange('twitter_url', e.target.value)}
                placeholder="https://twitter.com/username"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="instagram">Instagram</Label>
              <Input
                id="instagram"
                type="url"
                value={editForm.instagram_url}
                onChange={(e) => handleFormChange('instagram_url', e.target.value)}
                placeholder="https://instagram.com/username"
              />
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="connected-accounts" className="border rounded-lg px-4">
          <AccordionTrigger className="hover:no-underline">
            <div className="flex items-center gap-2">
              <LinkIcon className="h-5 w-5 text-primary" />
              <span>Connected Accounts</span>
            </div>
          </AccordionTrigger>
          <AccordionContent className="space-y-4 pb-4">
            <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-card/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#5865F2] flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515a.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0a12.64 12.64 0 0 0-.617-1.25a.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057a19.9 19.9 0 0 0 5.993 3.03a.078.078 0 0 0 .084-.028a14.09 14.09 0 0 0 1.226-1.994a.076.076 0 0 0-.041-.106a13.107 13.107 0 0 1-1.872-.892a.077.077 0 0 1-.008-.128a10.2 10.2 0 0 0 .372-.292a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127a12.299 12.299 0 0 1-1.873.892a.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028a19.839 19.839 0 0 0 6.002-3.03a.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419c0-1.333.956-2.419 2.157-2.419c1.21 0 2.176 1.096 2.157 2.42c0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419c0-1.333.955-2.419 2.157-2.419c1.21 0 2.176 1.096 2.157 2.42c0 1.333-.946 2.418-2.157 2.418z"/>
                  </svg>
                </div>
                <div>
                  <p className="font-medium text-foreground">Discord</p>
                  {discordConnected ? (
                    <p className="text-sm text-muted-foreground">Connected as {discordConnected}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground">Not connected</p>
                  )}
                </div>
              </div>
              {discordConnected ? (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={handleDiscordDisconnect}
                  className="gap-2"
                >
                  <Unlink className="h-4 w-4" />
                  Disconnect
                </Button>
              ) : (
                <Button 
                  onClick={handleDiscordConnect}
                  className="gap-2"
                >
                  <Link2 className="h-4 w-4" />
                  Connect Discord
                </Button>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <div className="sticky bottom-0 bg-background pt-4 pb-2 border-t border-border mt-6">
        <Button onClick={handleSave} className="w-full" size="lg">
          Save Changes
        </Button>
      </div>
    </div>
  );
}