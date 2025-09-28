import { useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FollowButton } from "@/components/ui/follow-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWallet } from "@/hooks/useWallet";
import { useFollow } from "@/hooks/useFollow";
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, Users, UserPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import verifiedBadge from "@/assets/verified.png";

interface User {
  id: string;
  wallet_address: string;
  display_name: string;
  bio: string;
  avatar_url: string;
  is_verified_creator: boolean;
}

export default function Following() {
  const navigate = useNavigate();
  const { address } = useWallet();
  const { following } = useFollow();

  // Get followers list
  const { data: followers = [], isLoading: isLoadingFollowers } = useQuery({
    queryKey: ['user-followers', address],
    queryFn: async () => {
      if (!address) return [];

      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address)
        .single();

      if (!user) return [];

      const { data: followersList } = await supabase
        .from('user_follows')
        .select(`
          follower_id,
          follower:users!follower_id(
            id,
            wallet_address,
            display_name,
            bio,
            avatar_url,
            is_verified_creator
          )
        `)
        .eq('following_id', user.id);

      return followersList || [];
    },
    enabled: !!address
  });

  const UserCard = ({ user, type }: { user: User; type: 'following' | 'follower' }) => (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar className="h-12 w-12">
              <AvatarImage src={user.avatar_url} />
              <AvatarFallback className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-background font-bold">
                {user.display_name?.[0] || user.wallet_address[2]}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-lg">{user.display_name || 'Anonymous'}</h3>
                {user.is_verified_creator && (
                  <div className="flex items-center gap-1">
                    <img src={verifiedBadge} alt="Verified" className="h-4 w-4" />
                  </div>
                )}
              </div>
              <p className="text-sm text-muted-foreground truncate">
                {user.bio || 'Creator on LUMIO'}
              </p>
              <p className="text-xs text-muted-foreground font-mono">
                {user.wallet_address.substring(0, 6)}...{user.wallet_address.substring(user.wallet_address.length - 4)}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/profile/${user.wallet_address}`)}
            >
              View Profile
            </Button>
            {user.wallet_address !== address && (
              <FollowButton 
                creatorWallet={user.wallet_address} 
                variant="default" 
                size="sm" 
              />
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  if (!address) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-12">
          <div className="text-center py-12">
            <Users className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-2xl font-bold mb-2">Connect Your Wallet</h2>
            <p className="text-muted-foreground">
              Please connect your wallet to view your following and followers
            </p>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      {/* Header */}
      <div className="bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20 py-8">
        <div className="container mx-auto px-4">
          <h1 className="text-3xl font-bold mb-2">Social Network</h1>
          <p className="text-muted-foreground">
            Manage your connections in the LUMIO creator community
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 py-8">
        <Tabs defaultValue="following" className="w-full">
          <TabsList className="grid w-full grid-cols-2 max-w-md mx-auto mb-8">
            <TabsTrigger value="following" className="flex items-center gap-2">
              <UserPlus className="h-4 w-4" />
              Following ({following.length})
            </TabsTrigger>
            <TabsTrigger value="followers" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Followers ({followers.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="following" className="space-y-4">
            {following.length === 0 ? (
              <div className="text-center py-12">
                <UserPlus className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-xl font-semibold mb-2">No Following Yet</h3>
                <p className="text-muted-foreground mb-4">
                  Start following creators to see their latest work and updates
                </p>
                <Button onClick={() => navigate('/creators')}>
                  Discover Creators
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 max-w-2xl mx-auto">
                {following.map((follow: any) => (
                  <UserCard 
                    key={follow.following_id} 
                    user={follow.following} 
                    type="following" 
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="followers" className="space-y-4">
            {isLoadingFollowers ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-lumio-primary" />
              </div>
            ) : followers.length === 0 ? (
              <div className="text-center py-12">
                <Users className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-xl font-semibold mb-2">No Followers Yet</h3>
                <p className="text-muted-foreground mb-4">
                  Create amazing content to attract followers to your profile
                </p>
                <Button onClick={() => navigate('/create')}>
                  Start Creating
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 max-w-2xl mx-auto">
                {followers.map((follower: any) => (
                  <UserCard 
                    key={follower.follower_id} 
                    user={follower.follower} 
                    type="follower" 
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <Footer />
    </div>
  );
}