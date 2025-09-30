import { useState } from "react";
import { ChevronLeft, ChevronRight, Sparkles, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";

interface SpotlightProject {
  id: string;
  name: string;
  description: string;
  banner_image: string;
  featured_image: string;
  creator_display_name: string;
  creator_avatar_url: string;
  creator_wallet: string;
  total_supply: number;
  floor_price: number;
  category: string;
}

export function Spotlight() {
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);

  const { data: spotlightProjects = [], isLoading } = useQuery({
    queryKey: ['spotlight-projects'],
    queryFn: async (): Promise<SpotlightProject[]> => {
      const { data, error } = await supabase
        .from('collections')
        .select(`
          id,
          name,
          description,
          banner_image,
          featured_image,
          total_supply,
          floor_price,
          category,
          creator:users!collections_creator_id_fkey (
            display_name,
            avatar_url,
            wallet_address
          )
        `)
        .eq('is_spotlight', true)
        .order('spotlight_priority', { ascending: false })
        .limit(10);

      if (error) {
        console.error('Error fetching spotlight projects:', error);
        return [];
      }

      return (data || []).map(item => ({
        id: item.id,
        name: item.name,
        description: item.description || '',
        banner_image: item.banner_image || item.featured_image || '',
        featured_image: item.featured_image || '',
        creator_display_name: item.creator?.display_name || 'Unknown',
        creator_avatar_url: item.creator?.avatar_url || '',
        creator_wallet: item.creator?.wallet_address || '',
        total_supply: item.total_supply || 0,
        floor_price: item.floor_price || 0,
        category: item.category || 'Art',
      }));
    }
  });

  const handlePrevious = () => {
    setCurrentIndex(prev => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex(prev => Math.min(spotlightProjects.length - 3, prev + 1));
  };

  const handleProjectClick = (project: SpotlightProject) => {
    navigate(`/profile/${project.creator_wallet}`);
  };

  if (isLoading) {
    return (
      <section className="relative py-12 overflow-hidden">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-3 mb-8">
            <Sparkles className="h-8 w-8 text-primary" />
            <h2 className="text-4xl font-bold">Spotlight</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <Card key={i} className="h-64 animate-pulse bg-muted" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (!spotlightProjects.length) {
    return null;
  }

  return (
    <section className="relative py-16 overflow-hidden bg-gradient-to-b from-background via-primary/5 to-background">
      {/* Background Effects */}
      <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-accent/10 pointer-events-none" />
      <div className="absolute top-10 left-10 w-96 h-96 bg-primary/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-96 h-96 bg-accent/20 rounded-full blur-3xl pointer-events-none" />

      <div className="container mx-auto px-4 relative z-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Sparkles className="h-8 w-8 text-primary animate-pulse" />
            <div>
              <h2 className="text-4xl font-bold bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                Spotlight
              </h2>
              <p className="text-muted-foreground mt-1">Featured projects reaching new heights</p>
            </div>
          </div>

          {/* Navigation */}
          {spotlightProjects.length > 3 && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={handlePrevious}
                disabled={currentIndex === 0}
                className="rounded-full"
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={handleNext}
                disabled={currentIndex >= spotlightProjects.length - 3}
                className="rounded-full"
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>
          )}
        </div>

        {/* Spotlight Grid */}
        <div className="relative overflow-hidden">
          <div 
            className="flex gap-6 transition-transform duration-500 ease-out"
            style={{ transform: `translateX(-${currentIndex * (100 / 3)}%)` }}
          >
            {spotlightProjects.map((project, index) => (
              <Card
                key={project.id}
                className="flex-shrink-0 w-full md:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] 
                         group cursor-pointer overflow-hidden border-2 hover:border-primary 
                         transition-all duration-300 hover:shadow-2xl hover:shadow-primary/20
                         hover:scale-[1.02]"
                onClick={() => handleProjectClick(project)}
              >
                {/* Large Featured Image */}
                <div className="relative h-80 overflow-hidden">
                  <img
                    src={project.banner_image || project.featured_image}
                    alt={project.name}
                    className="w-full h-full object-cover transition-transform duration-500 
                             group-hover:scale-110"
                  />
                  
                  {/* Gradient Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  
                  {/* Spotlight Badge */}
                  <Badge 
                    className="absolute top-4 right-4 bg-primary/90 backdrop-blur-sm 
                             text-primary-foreground border-0"
                  >
                    <Sparkles className="h-3 w-3 mr-1" />
                    Spotlight
                  </Badge>

                  {/* Category Badge */}
                  <Badge 
                    variant="secondary"
                    className="absolute top-4 left-4 backdrop-blur-sm"
                  >
                    {project.category}
                  </Badge>

                  {/* Content Overlay */}
                  <div className="absolute bottom-0 left-0 right-0 p-6">
                    <div className="flex items-center gap-3 mb-3">
                      {project.creator_avatar_url && (
                        <img
                          src={project.creator_avatar_url}
                          alt={project.creator_display_name}
                          className="w-10 h-10 rounded-full border-2 border-white"
                        />
                      )}
                      <div>
                        <p className="text-xs text-white/80 uppercase tracking-wider">
                          {project.creator_display_name}
                        </p>
                        <h3 className="text-2xl font-bold text-white">
                          {project.name}
                        </h3>
                      </div>
                    </div>
                    
                    <p className="text-sm text-white/90 line-clamp-2 mb-4">
                      {project.description}
                    </p>

                    <div className="flex items-center justify-between">
                      <div className="flex gap-4">
                        {project.floor_price > 0 && (
                          <div>
                            <p className="text-xs text-white/60">Floor Price</p>
                            <p className="text-lg font-bold text-white">{project.floor_price} G</p>
                          </div>
                        )}
                        {project.total_supply > 0 && (
                          <div>
                            <p className="text-xs text-white/60">Supply</p>
                            <p className="text-lg font-bold text-white">{project.total_supply}</p>
                          </div>
                        )}
                      </div>

                      <Button 
                        variant="secondary" 
                        size="sm"
                        className="gap-2 bg-white/20 backdrop-blur-sm hover:bg-white/30 
                                 text-white border-white/30"
                      >
                        View <ExternalLink className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Indicators */}
        {spotlightProjects.length > 3 && (
          <div className="flex justify-center gap-2 mt-8">
            {Array.from({ length: Math.ceil(spotlightProjects.length / 3) }).map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  Math.floor(currentIndex / 3) === index 
                    ? 'w-8 bg-primary' 
                    : 'w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
