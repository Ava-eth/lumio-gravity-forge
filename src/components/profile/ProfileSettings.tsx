import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Settings } from 'lucide-react';

interface ProfileSettingsProps {
  profileUser: any;
  onUpdateProfile: (data: any) => void;
}

export function ProfileSettings({ profileUser, onUpdateProfile }: ProfileSettingsProps) {
  const [editForm, setEditForm] = useState({
    display_name: profileUser?.display_name || '',
    bio: profileUser?.bio || '',
    avatar_url: profileUser?.avatar_url || '',
    banner_url: profileUser?.banner_url || '',
    website_url: profileUser?.website_url || '',
    twitter_url: profileUser?.twitter_url || '',
    instagram_url: profileUser?.instagram_url || '',
  });

  const handleSave = () => {
    onUpdateProfile(editForm);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Settings className="w-6 h-6 text-primary" />
        <h2 className="text-2xl font-bold">Profile Settings</h2>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Basic Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="display-name">Display Name</Label>
              <Input
                id="display-name"
                value={editForm.display_name}
                onChange={(e) => setEditForm({...editForm, display_name: e.target.value})}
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
                onChange={(e) => setEditForm({...editForm, website_url: e.target.value})}
                placeholder="https://yourwebsite.com"
              />
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              value={editForm.bio}
              onChange={(e) => setEditForm({...editForm, bio: e.target.value})}
              placeholder="Tell us about yourself"
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Images</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="avatar">Avatar Image URL</Label>
            <Input
              id="avatar"
              type="url"
              value={editForm.avatar_url}
              onChange={(e) => setEditForm({...editForm, avatar_url: e.target.value})}
              placeholder="https://example.com/avatar.jpg"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="banner">Banner Image URL</Label>
            <Input
              id="banner"
              type="url"
              value={editForm.banner_url}
              onChange={(e) => setEditForm({...editForm, banner_url: e.target.value})}
              placeholder="https://example.com/banner.jpg"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Social Links</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="twitter">Twitter</Label>
            <Input
              id="twitter"
              type="url"
              value={editForm.twitter_url}
              onChange={(e) => setEditForm({...editForm, twitter_url: e.target.value})}
              placeholder="https://twitter.com/username"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="instagram">Instagram</Label>
            <Input
              id="instagram"
              type="url"
              value={editForm.instagram_url}
              onChange={(e) => setEditForm({...editForm, instagram_url: e.target.value})}
              placeholder="https://instagram.com/username"
            />
          </div>
        </CardContent>
      </Card>

      <Button onClick={handleSave} className="w-full">
        Save Changes
      </Button>
    </div>
  );
}