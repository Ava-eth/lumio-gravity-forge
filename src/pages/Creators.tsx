import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyableAddress } from "@/components/ui/copyable-address";
import { ShieldCheck, Trophy, Eye, Palette, CheckCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Creators() {
  const navigate = useNavigate();

  // Mock data - in real app, fetch from database
  const topCreators = [
    {
      id: "1",
      wallet_address: "0xC928E0e89F1267A5bd7bF900536884441D4b8E30",
      display_name: "Press",
      bio: "CEO LUMIO",
      avatar_url: "https://img.cryptorank.io/coins/gravity1720082223625.png",
      banner_url: "https://img.cryptorank.io/coins/gravity1720082223625.png",
      is_verified_creator: true,
      stats: {
        totalSales: "1,250.5 G",
        totalNFTs: 42,
        followers: "12.3K"
      },
      featuredNFTs: [
        { name: "Gravity Genesis #1", image: "/api/placeholder/200/200", price: "50 G" },
        { name: "Alpha Collection #7", image: "/api/placeholder/200/200", price: "25 G" },
        { name: "Digital Dreams #12", image: "/api/placeholder/200/200", price: "75 G" },
      ]
    },
    {
      id: "2", 
      wallet_address: "0x742d35Cc6634C0532925a3b8d56789f4F5990281",
      display_name: "ArtMaster",
      bio: "Digital artist & NFT enthusiast",
      avatar_url: "/api/placeholder/100/100",
      banner_url: "/api/placeholder/400/200",
      is_verified_creator: true,
      stats: {
        totalSales: "890.2 G", 
        totalNFTs: 28,
        followers: "8.7K"
      },
      featuredNFTs: [
        { name: "Cosmic Voyage #3", image: "/api/placeholder/200/200", price: "40 G" },
        { name: "Neon Dreams #15", image: "/api/placeholder/200/200", price: "30 G" },
        { name: "Future Vision #8", image: "/api/placeholder/200/200", price: "60 G" },
      ]
    },
    {
      id: "3",
      wallet_address: "0x8ba1f109551bD432803012645Hac136c72fdbb25",
      display_name: "CryptoArtist",
      bio: "Creating the future of digital art",
      avatar_url: "/api/placeholder/100/100", 
      banner_url: "/api/placeholder/400/200",
      is_verified_creator: true,
      stats: {
        totalSales: "567.8 G",
        totalNFTs: 35,
        followers: "5.2K"
      },
      featuredNFTs: [
        { name: "Abstract Flow #2", image: "/api/placeholder/200/200", price: "35 G" },
        { name: "Digital Harmony #9", image: "/api/placeholder/200/200", price: "45 G" },
        { name: "Tech Genesis #4", image: "/api/placeholder/200/200", price: "55 G" },
      ]
    }
  ];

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
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
          {topCreators.map((creator) => (
            <Card key={creator.id} className="overflow-hidden hover:shadow-lg transition-shadow">
              {/* Banner */}
              <div className="h-32 bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20 relative">
                <img 
                  src={creator.banner_url} 
                  alt={`${creator.display_name} banner`}
                  className="w-full h-full object-cover"
                />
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
                    <Badge variant="secondary" className="flex items-center gap-1 bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400 border-blue-200 dark:border-blue-800">
                      <CheckCircle className="h-3 w-3 fill-current" />
                      Verified
                    </Badge>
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

                {/* Featured NFTs */}
                <div>
                  <h4 className="font-semibold mb-3 flex items-center gap-2">
                    <Palette className="h-4 w-4" />
                    Featured Artwork
                  </h4>
                  <div className="grid grid-cols-3 gap-2">
                    {creator.featuredNFTs.map((nft, index) => (
                      <div key={index} className="relative group cursor-pointer">
                        <div className="aspect-square bg-gradient-to-br from-lumio-primary/10 to-lumio-secondary/10 rounded-lg overflow-hidden">
                          <div className="w-full h-full bg-lumio-surface rounded-lg flex items-center justify-center">
                            <Palette className="h-8 w-8 text-lumio-primary opacity-50" />
                          </div>
                        </div>
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                          <div className="text-center text-white">
                            <p className="text-xs font-medium">{nft.name}</p>
                            <p className="text-xs text-lumio-primary font-bold">{nft.price}</p>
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
      </div>
    </div>
  );
}