import { useState, useEffect } from "react";
import { Check, X, Shield, User, FileText, ExternalLink, Upload } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useCreatorVerification } from "@/hooks/useCreatorVerification";
import { useWallet } from "@/hooks/useWallet";
import { useToast } from "@/hooks/use-toast";

export function CreatorVerification() {
  const { user, loading: walletLoading } = useWallet();
  const { 
    loading, 
    error, 
    verifyGalxePassport, 
    updateProfile, 
    getVerificationStatus 
  } = useCreatorVerification();
  const { toast } = useToast();

  const [verificationStatus, setVerificationStatus] = useState<any>(null);
  const [profileData, setProfileData] = useState({
    display_name: '',
    bio: '',
    avatar_url: '',
    banner_url: '',
    website_url: '',
    twitter_url: '',
    instagram_url: ''
  });

  useEffect(() => {
    if (user) {
      setProfileData({
        display_name: user.display_name || '',
        bio: user.bio || '',
        avatar_url: user.avatar_url || '',
        banner_url: user.banner_url || '',
        website_url: user.website_url || '',
        twitter_url: user.twitter_url || '',
        instagram_url: user.instagram_url || ''
      });
      loadVerificationStatus();
    }
  }, [user]);

  const loadVerificationStatus = async () => {
    const status = await getVerificationStatus();
    if (status) {
      setVerificationStatus(status);
    }
  };

  const handleProfileUpdate = async () => {
    const success = await updateProfile(profileData);
    if (success) {
      toast({
        title: "Profile Updated",
        description: "Your profile has been updated successfully.",
      });
      await loadVerificationStatus();
    } else if (error) {
      toast({
        title: "Update Failed",
        description: error,
        variant: "destructive",
      });
    }
  };

  const handleGalxeVerification = async () => {
    const verified = await verifyGalxePassport();
    if (verified) {
      toast({
        title: "Galxe Passport Verified",
        description: "Your Galxe passport has been verified successfully!",
      });
      await loadVerificationStatus();
    } else {
      toast({
        title: "Verification Failed",
        description: error || "Failed to verify Galxe passport. Make sure you have an active passport.",
        variant: "destructive",
      });
    }
  };

  if (walletLoading) {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardContent className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-3/4" />
            <div className="h-4 bg-muted rounded w-1/2" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!user) {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardContent className="p-6 text-center">
          <p className="text-muted-foreground">Please connect your wallet to verify as a creator.</p>
        </CardContent>
      </Card>
    );
  }

  // Must match database trigger requirements exactly
  const isProfileComplete = !!(
    profileData.display_name.trim() &&
    profileData.avatar_url.trim() &&
    profileData.banner_url.trim()
  );

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Requirements Overview */}
      <Alert>
        <Shield className="h-4 w-4" />
        <AlertDescription className="space-y-2">
          <p className="font-semibold">To Deploy Collections:</p>
          <p>✓ Complete your profile (name, avatar, banner)</p>
          <p>✓ Verify your Galxe Passport</p>
          <p className="font-semibold mt-3">To Get Verified Badge:</p>
          <p>You must pass ALL checkmarks below (profile, passport, deploy 1 collection, mint 30% of first collection, and connect Discord)</p>
          <p className="text-xs mt-2 text-muted-foreground">Note: First collection must have max_supply ≥ 10 (excludes 1/1s and small editions)</p>
        </AlertDescription>
      </Alert>

      {/* Verification Status Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Creator Verification Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-lumio-surface">
              <div className="flex items-center gap-3">
                <User className="w-5 h-5" />
                <span>Profile Completion</span>
              </div>
              <Badge variant={isProfileComplete ? "default" : "secondary"}>
                {isProfileComplete ? (
                  <><Check className="w-3 h-3 mr-1" /> Complete</>
                ) : (
                  <><X className="w-3 h-3 mr-1" /> Incomplete</>
                )}
              </Badge>
            </div>
            
            <div className="flex items-center justify-between p-3 rounded-lg bg-lumio-surface">
              <div className="flex items-center gap-3">
                <Shield className="w-5 h-5" />
                <span>Galxe Passport</span>
              </div>
              <Badge variant={verificationStatus?.galxePassportVerified ? "default" : "secondary"}>
                {verificationStatus?.galxePassportVerified ? (
                  <><Check className="w-3 h-3 mr-1" /> Verified</>
                ) : (
                  <><X className="w-3 h-3 mr-1" /> Not Verified</>
                )}
              </Badge>
            </div>
            
            <div className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-lumio-primary/10 to-lumio-secondary/10 border border-lumio-primary/20">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5" />
                <span className="font-medium">Creator Status</span>
              </div>
              <Badge variant={verificationStatus?.isVerifiedCreator ? "default" : "outline"} 
                     className={verificationStatus?.isVerifiedCreator ? "bg-gradient-to-r from-lumio-primary to-lumio-secondary text-background" : ""}>
                {verificationStatus?.isVerifiedCreator ? (
                  <><Check className="w-3 h-3 mr-1" /> Verified Creator</>
                ) : (
                  <><X className="w-3 h-3 mr-1" /> Not Verified</>
                )}
              </Badge>
            </div>
          </div>
          
          {verificationStatus?.isVerifiedCreator && verificationStatus?.verificationDate && (
            <Alert className="mt-4">
              <Check className="h-4 w-4" />
              <AlertDescription>
                You became a verified creator on {new Date(verificationStatus.verificationDate).toLocaleDateString()}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Profile Completion */}
      <Card>
        <CardHeader>
          <CardTitle>Complete Your Profile (Required for Deployment)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="display_name">Display Name *</Label>
              <Input
                id="display_name"
                value={profileData.display_name}
                onChange={(e) => setProfileData(prev => ({ ...prev, display_name: e.target.value }))}
                placeholder="Enter your display name"
              />
            </div>
            <div>
              <Label htmlFor="avatar_url">Avatar URL *</Label>
              <Input
                id="avatar_url"
                value={profileData.avatar_url}
                onChange={(e) => setProfileData(prev => ({ ...prev, avatar_url: e.target.value }))}
                placeholder="https://example.com/avatar.jpg"
              />
            </div>
          </div>
          
          <div>
            <Label htmlFor="banner_url">Banner URL *</Label>
            <Input
              id="banner_url"
              value={profileData.banner_url}
              onChange={(e) => setProfileData(prev => ({ ...prev, banner_url: e.target.value }))}
              placeholder="https://example.com/banner.jpg"
            />
          </div>
          
          <div>
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              value={profileData.bio}
              onChange={(e) => setProfileData(prev => ({ ...prev, bio: e.target.value }))}
              placeholder="Tell us about yourself..."
              rows={3}
            />
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="website_url">Website</Label>
              <Input
                id="website_url"
                value={profileData.website_url}
                onChange={(e) => setProfileData(prev => ({ ...prev, website_url: e.target.value }))}
                placeholder="https://yourwebsite.com"
              />
            </div>
            <div>
              <Label htmlFor="twitter_url">Twitter</Label>
              <Input
                id="twitter_url"
                value={profileData.twitter_url}
                onChange={(e) => setProfileData(prev => ({ ...prev, twitter_url: e.target.value }))}
                placeholder="https://twitter.com/yourusername"
              />
            </div>
            <div>
              <Label htmlFor="instagram_url">Instagram</Label>
              <Input
                id="instagram_url"
                value={profileData.instagram_url}
                onChange={(e) => setProfileData(prev => ({ ...prev, instagram_url: e.target.value }))}
                placeholder="https://instagram.com/yourusername"
              />
            </div>
          </div>
          
          <Button 
            onClick={handleProfileUpdate} 
            disabled={loading || !isProfileComplete}
            className="w-full"
          >
            {loading ? "Updating..." : "Update Profile"}
          </Button>
        </CardContent>
      </Card>

      {/* Galxe Passport Verification */}
      <Card>
        <CardHeader>
          <CardTitle>Galxe Passport Verification</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-sm text-muted-foreground">
            <p><strong>Required to deploy collections.</strong> You need an active Galxe passport NFT to create and deploy NFT collections. This also contributes to earning the verified creator badge.</p>
          </div>
          
          <div className="flex items-center gap-4">
            <Button
              onClick={handleGalxeVerification}
              disabled={loading || !isProfileComplete}
              variant="outline"
              className="flex-1"
            >
              {loading ? "Verifying..." : "Verify Galxe Passport"}
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => window.open('https://galxe.com/passport', '_blank')}
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              Get Passport
            </Button>
          </div>
          
          {!isProfileComplete && (
            <Alert>
              <AlertDescription>
                Please complete your profile first before verifying your Galxe passport.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}