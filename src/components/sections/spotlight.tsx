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
  category: string;
  spotlight_url?: string;
  spotlight_action?: string;
}

export function Spotlight() {
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);

  // Demo spotlight data
  const demoSpotlightProjects: SpotlightProject[] = [
    {
      id: 'demo-1',
      name: 'Cosmic Dreamscapes',
      description: 'Journey through surreal digital landscapes where reality bends and imagination takes flight. A collection of 10,000 unique pieces exploring the boundaries of digital art.',
      banner_image: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=800&q=80',
      featured_image: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=800&q=80',
      creator_display_name: 'ArtByAlex',
      creator_avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=alex',
      creator_wallet: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      category: 'Digital Art'
    },
    {
      id: 'demo-2',
      name: 'Neon Genesis',
      description: 'Cyberpunk-inspired collectibles featuring vibrant neon aesthetics and futuristic themes. Limited edition drops celebrating the fusion of technology and art.',
      banner_image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&q=80',
      featured_image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&q=80',
      creator_display_name: 'NeonDreamer',
      creator_avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=neon',
      creator_wallet: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
      category: 'Cyberpunk'
    },
    {
      id: 'demo-3',
      name: 'Abstract Dimensions',
      description: 'Explore parallel dimensions through abstract geometric patterns and mesmerizing color combinations. Each piece is a gateway to infinite possibilities.',
      banner_image: 'https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=800&q=80',
      featured_image: 'https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=800&q=80',
      creator_display_name: 'GeometryLabs',
      creator_avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=geometry',
      creator_wallet: '0xdD2FD4581271e230360230F9337D5c0430Bf44C0',
      category: 'Abstract'
    },
    {
      id: 'demo-4',
      name: 'Ethereal Beings',
      description: 'A mystical collection of otherworldly creatures and beings from forgotten realms. Hand-crafted with intricate details and captivating stories.',
      banner_image: 'https://images.unsplash.com/photo-1635236066411-8cfe80d05667?w=800&q=80',
      featured_image: 'https://images.unsplash.com/photo-1635236066411-8cfe80d05667?w=800&q=80',
      creator_display_name: 'MysticMint',
      creator_avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=mystic',
      creator_wallet: '0xbDA5747bFD65F08deb54cb465eB87D40e51B197E',
      category: 'Fantasy'
    }
  ];

  const { data: dbSpotlightProjects = [], isLoading } = useQuery({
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
          category,
          creator_id,
          spotlight_url,
          spotlight_action
        `)
        .eq('is_spotlight', true)
        .order('spotlight_priority', { ascending: false })
        .limit(10);

      if (error) {
        console.error('Error fetching spotlight projects:', error);
        return [];
      }

      // Fetch creator details separately
      const collectionsWithCreators = await Promise.all(
        (data || []).map(async (collection) => {
          const { data: creator } = await supabase
            .from('users')
            .select('display_name, avatar_url, wallet_address')
            .eq('id', collection.creator_id)
            .single();

          return {
            id: collection.id,
            name: collection.name,
            description: collection.description || '',
            banner_image: collection.banner_image || collection.featured_image || '',
            featured_image: collection.featured_image || '',
            creator_display_name: creator?.display_name || 'Unknown',
            creator_avatar_url: creator?.avatar_url || '',
            creator_wallet: creator?.wallet_address || '',
            category: collection.category || 'Art',
            spotlight_url: collection.spotlight_url,
            spotlight_action: collection.spotlight_action || 'view_creator',
          };
        })
      );

      return collectionsWithCreators;
    }
  });

  // Use database projects if available, otherwise use demo data
  const spotlightProjects = dbSpotlightProjects.length > 0 ? dbSpotlightProjects : demoSpotlightProjects;

  const handlePrevious = () => {
    setCurrentIndex(prev => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex(prev => Math.min(spotlightProjects.length - 3, prev + 1));
  };

  const handleProjectClick = (project: SpotlightProject) => {
    if (project.spotlight_url) {
      window.open(project.spotlight_url, '_blank');
    } else if (project.spotlight_action === 'view_creator') {
      navigate(`/profile/${project.creator_wallet}`);
    }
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
                {/* Large Featured Image - Increased by 25% (from h-80 to h-100) */}
                <div className="relative h-[25rem] overflow-hidden">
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

                    <div className="flex items-center justify-end">
                      <Button 
                        variant="secondary" 
                        size="sm"
                        className="gap-2 bg-white/20 backdrop-blur-sm hover:bg-white/30 
                                 text-white border-white/30"
                      >
                        View Project <ExternalLink className="h-4 w-4" />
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
