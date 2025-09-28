import { Loader2 } from "lucide-react";
import { CreatorCard } from "@/components/creators/CreatorCard";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUserStats } from "@/hooks/useUserStats";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import verifiedBadge from "@/assets/verified.png";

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

        // Transform data without dummy stats - stats will be fetched per creator
        const creatorsWithStats = (users || []).map((user) => ({
          id: user.id,
          wallet_address: user.wallet_address,
          display_name: user.display_name || 'Anonymous Creator',
          bio: user.bio || 'Verified creator on LUMIO',
          avatar_url: user.avatar_url || '',
          banner_url: user.banner_url,
          is_verified_creator: user.is_verified_creator,
          stats: {
            totalSales: '0',
            totalNFTs: 0,
            followers: '0'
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
      <Navbar />
      {/* Header */}
     <div 
  className="bg-[url('https://images.unsplash.com/photo-1705327294763-example')] bg-cover bg-center py-16">
  {/* content */}
</div>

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
              <CreatorCard key={creator.id} creator={creator} />
            ))}
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
}