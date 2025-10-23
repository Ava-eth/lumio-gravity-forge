import { Loader2 } from "lucide-react";
import CreatorListItem from "@/components/creators/CreatorListItem";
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

  // Scroll to top when component mounts
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const fetchCreators = async () => {
      try {
        // Fetch verified creators using secure function
        const { data: users, error } = await supabase.rpc("get_verified_creators");
        if (error) throw error;

        // Transform data; keep stats initially default — will be loaded in cards if needed
        const creatorsWithStats: Creator[] = (users || []).map((user: any) => ({
          id: user.id,
          wallet_address: user.wallet_address,
          display_name: user.display_name || "Anonymous Creator",
          bio: user.bio || "Verified creator on LUMIO",
          avatar_url: user.avatar_url || "",
          banner_url: user.banner_url,
          is_verified_creator: !!user.is_verified_creator,
          stats: {
            totalSales: "0",
            totalNFTs: 0,
            followers: "0",
          },
        }));

        setCreators(creatorsWithStats);
      } catch (error) {
        console.error("Error fetching creators:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchCreators();
  }, []);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      {/* Header */}
      <div className="bg-[url('')] bg-cover bg-center py-12 bg-blue-950 sm:py-0">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-4 bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-blue-500">
              Creators
            </h1>
            <p className="text-base lg:text-lg max-w-2xl mx-auto text-muted-foreground px-4">
              Discover verified creators on LUMIO — click any creator to view their profile.
            </p>
          </div>
        </div>
      </div>

      {/* Creators List */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 flex-1">
        {isLoading ? (
          <div className="flex justify-center items-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
          </div>
        ) : creators.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No verified creators found.</p>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto">
            {/* Compact vertical list */}
            <ul className="space-y-3">
              {creators.map((c) => (
                <CreatorListItem key={c.id} creator={c} />
              ))}
            </ul>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
