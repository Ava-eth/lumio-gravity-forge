import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyableAddress } from "@/components/ui/copyable-address";
import { ShieldCheck, Trophy, Eye, Palette, CheckCircle, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import verifiedBadge from "@/assets/verified-badge.png";

interface Creator {
  id: string;
  wallet_address: string;
  display_name: string;
  bio: string;
  avatar_url: string;
  banner_url?: string;
  is_verified_creator: boolean;
  stats: {
    totalSales: string;
    totalNFTs: number;
    followers: string;
  };
}

export default function Creators() {
  const navigate = useNavigate();
  const [creators, setCreators] = useState<Creator[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchCreators = async () => {
      try {
        // Fetch verified creators from database
        const { data: users, error } = await supabase
          .from('users')
          .select('*')
          .eq('is_verified_creator', true)
          .order('created_at', { ascending: false });

        if (error) throw error;

        // Transform data and add stats (in real app, these would come from aggregated data)
        const creatorsWithStats = (users || []).map((user, index) => ({
          id: user.id,
          wallet_address: user.wallet_address,
          display_name: user.display_name || 'Anonymous Creator',
          bio: user.bio || 'Verified creator on LUMIO',
          avatar_url: user.avatar_url || '',
          banner_url: user.banner_url,
          is_verified_creator: user.is_verified_creator,
          stats: {
            // These would be calculated from actual data in a real app
            totalSales: `${(Math.random() * 1000 + 100).toFixed(1)} G`,
            totalNFTs: Math.floor(Math.random() * 50 + 10),
            followers: `${(Math.random() * 15 + 1).toFixed(1)}K`
          }
        }));

        setCreators(creatorsWithStats);
      } catch (error) {
        console.error('Error fetching creators:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCreators();
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20 py-16">
        <div className="container mx-auto px-4">
          <div className="text-center">
            <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
              Top Creators
            </h1>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Discover the most talented verified creators on LUMIO. Explore their collections and connect with the artists shaping the future of digital art.
            </p>
          </div>
        </div>
      </div>

      {/* Creators Grid */}
      <div className="container mx-auto px-4 py-12">
        {isLoading ? (
          <div className="flex justify-center items-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
          </div>
        ) : creators.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No verified creators found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
            {creators.map((creator) => (
            <Card key={creator.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                {/* Banner */}
                <div className="h-32 bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20 relative">
                  {creator.banner_url ? (
                    <img 
                      src={creator.banner_url} 
                      alt={`${creator.display_name} banner`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20" />
                  )}
                <div className="absolute -bottom-6 left-6">
                  <Avatar className="h-16 w-16 border-4 border-background">
                    <AvatarImage src={creator.avatar_url} />
                    <AvatarFallback className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-background text-lg font-bold">
                      {creator.display_name[0]}
                    </AvatarFallback>
                  </Avatar>
                </div>
              </div>

              <CardHeader className="pt-8">
                <div className="flex items-center gap-2 mb-2">
                  <CardTitle className="text-xl">{creator.display_name}</CardTitle>
                  {creator.is_verified_creator && (
                    <div className="flex items-center gap-1">
                      <img 
                        src={verifiedBadge} 
                        alt="Verified" 
                        className="h-4 w-4"
                      />
                      <span className="text-xs font-medium text-blue-600 dark:text-blue-400">Verified</span>
                    </div>
                  )}
                </div>
                <p className="text-muted-foreground text-sm">{creator.bio}</p>
                <CopyableAddress 
                  address={creator.wallet_address}
                  isVerified={creator.is_verified_creator}
                  className="mt-2"
                />
              </CardHeader>

              <CardContent className="space-y-6">
                {/* Stats */}
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Total Sales</p>
                    <p className="text-lg font-bold text-lumio-primary">{creator.stats.totalSales}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">NFTs</p>
                    <p className="text-lg font-bold">{creator.stats.totalNFTs}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Followers</p>
                    <p className="text-lg font-bold">{creator.stats.followers}</p>
                  </div>
                </div>

                {/* Featured Artwork Placeholder */}
                <div>
                  <h4 className="font-semibold mb-3 flex items-center gap-2">
                    <Palette className="h-4 w-4" />
                    Featured Artwork
                  </h4>
                  <div className="grid grid-cols-3 gap-2">
                    {[1, 2, 3].map((index) => (
                      <div key={index} className="relative group cursor-pointer">
                        <div className="aspect-square bg-gradient-to-br from-lumio-primary/10 to-lumio-secondary/10 rounded-lg overflow-hidden">
                          <div className="w-full h-full bg-lumio-surface rounded-lg flex items-center justify-center">
                            <Palette className="h-8 w-8 text-lumio-primary opacity-50" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2">
                  <Button 
                    variant="default" 
                    className="flex-1"
                    onClick={() => navigate(`/profile/${creator.wallet_address}`)}
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    View Profile
                  </Button>
                  <Button variant="outline" className="flex-1">
                    <Trophy className="h-4 w-4 mr-2" />
                    Collection
                  </Button>
                </div>
              </CardContent>
            </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}