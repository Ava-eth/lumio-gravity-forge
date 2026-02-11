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
import { useClientPagination, LoadMoreTrigger } from "@/hooks/useClientPagination";

export default function Creators() {
  const navigate = useNavigate();
  const { creators, loading: isLoading } = useCreatorsWithStats();

  // Client-side pagination for creators - load 20 at a time
  const { visibleItems: paginatedCreators, hasMore, loadMoreRef } = useClientPagination({
    items: creators,
    pageSize: 20,
  });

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
          <div className="max-w-4xl mx-auto">
            <div className="border border-border rounded-lg overflow-hidden">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="flex items-center gap-4 p-3 pr-4 border-b border-border/50 last:border-b-0 animate-pulse">
                  <div className="w-12 h-12 rounded-full bg-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-32 bg-muted rounded" />
                    <div className="h-3 w-48 bg-muted rounded" />
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <div className="h-3 w-16 bg-muted rounded" />
                    <div className="h-4 w-8 bg-muted rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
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
            <ul className="border border-border rounded-lg overflow-hidden">
              {paginatedCreators.map((c) => (
                <CreatorListItem key={c.id} creator={c} />
              ))}
            </ul>
            <LoadMoreTrigger
              loadMoreRef={loadMoreRef}
              hasMore={hasMore}
              loadedCount={paginatedCreators.length}
              totalCount={creators.length}
            />
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
