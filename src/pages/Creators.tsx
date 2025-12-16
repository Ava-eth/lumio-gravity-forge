import { Loader2, BookOpen } from "lucide-react";
import CreatorListItem from "@/components/creators/CreatorListItem";
import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { useCreatorsWithStats } from "@/hooks/useCreatorsWithStats";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { ShimmerGrid } from "@/components/ui/shimmer-card";
import { CreatorsCarousel } from "@/components/sections/creators-carousel";
import { Button } from "@/components/ui/button";

export default function Creators() {
  const navigate = useNavigate();
  const { creators, loading: isLoading } = useCreatorsWithStats();

  // Scroll to top when component mounts
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div
      className="min-h-screen flex flex-col
                 {/* bg-[url('')]  */}
                 bg-cover bg-center bg-fixed bg-no-repeat"
    >
      <Navbar />

      {/* Featured Creators Carousel - Replaces Header */}
      <CreatorsCarousel />

      {/* Creators List */}
      <div className="container mx-auto px-4 py-12 flex-1">
        {isLoading ? (
          <ShimmerGrid count={6} variant="creator" columns={1} />
        ) : creators.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No verified creators found.</p>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto">
            <div className="mb-6">
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => navigate('/guide')}
              >
                <BookOpen className="h-4 w-4 mr-2" />
                Creator Guide - Learn How to Deploy Collections
              </Button>
            </div>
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
