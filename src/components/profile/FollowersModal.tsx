import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FollowButton } from "@/components/ui/follow-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from "@/hooks/useWallet";
import { useNavigate } from "react-router-dom";
import { Loader2, Users, UserPlus } from "lucide-react";
import verifiedBadge from "@/assets/verified.png";

interface FollowersModalProps {
  userAddress: string;
  children: React.ReactNode;
}

interface User {
  id: string;
  wallet_address: string;
  display_name: string;
  bio: string;
  avatar_url: string;
  is_verified_creator: boolean;
}

export function FollowersModal({ userAddress, children }: FollowersModalProps) {
  const { address: currentAddress } = useWallet();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  // Get followers list
  const { data: followers = [], isLoading: isLoadingFollowers } = useQuery({
    queryKey: ['user-followers', userAddress],
    queryFn: async () => {
      if (!userAddress) return [];

      const { data: user } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', userAddress)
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
    enabled: !!userAddress && open
  });

  // Get following list
  const { data: following = [], isLoading: isLoadingFollowing } = useQuery({
    queryKey: ['user-following-list', userAddress],
    queryFn: async () => {
      if (!userAddress) return [];

      const { data: user } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', userAddress)
        .single();

      if (!user) return [];

      const { data: followingList } = await supabase
        .from('user_follows')
        .select(`
          following_id,
          following:users!following_id(
            id,
            wallet_address,
            display_name,
            bio,
            avatar_url,
            is_verified_creator
          )
        `)
        .eq('follower_id', user.id);

      return followingList || [];
    },
    enabled: !!userAddress && open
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
                <h3 className="font-semibold text-sm">{user.display_name || 'Anonymous'}</h3>
                {user.is_verified_creator && (
                  <img src={verifiedBadge} alt="Verified" className="h-3 w-3" />
                )}
              </div>
              <p className="text-xs text-muted-foreground truncate">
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
              onClick={() => {
                navigate(`/profile/${user.wallet_address}`);
                setOpen(false);
              }}
            >
              View
            </Button>
            {user.wallet_address !== currentAddress && (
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

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Social Connections
          </DialogTitle>
        </DialogHeader>
        
        <Tabs defaultValue="followers" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="followers" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Followers ({followers.length})
            </TabsTrigger>
            <TabsTrigger value="following" className="flex items-center gap-2">
              <UserPlus className="h-4 w-4" />
              Following ({following.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="followers" className="max-h-96 overflow-y-auto">
            <div className="space-y-3">
              {isLoadingFollowers ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-lumio-primary" />
                </div>
              ) : followers.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground">No followers yet</p>
                </div>
              ) : (
                followers.map((follower: any) => (
                  <UserCard 
                    key={follower.follower_id} 
                    user={follower.follower} 
                    type="follower" 
                  />
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="following" className="max-h-96 overflow-y-auto">
            <div className="space-y-3">
              {isLoadingFollowing ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-lumio-primary" />
                </div>
              ) : following.length === 0 ? (
                <div className="text-center py-8">
                  <UserPlus className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground">Not following anyone yet</p>
                </div>
              ) : (
                following.map((follow: any) => (
                  <UserCard 
                    key={follow.following_id} 
                    user={follow.following} 
                    type="following" 
                  />
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}