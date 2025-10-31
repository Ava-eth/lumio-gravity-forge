/**
 * Enhanced Upcoming Projects Component
 * 
 * Features:
 * - Live countdown timers to mint
 * - Follow/unfollow functionality
 * - Social media links
 * - Category filtering
 * - Direct mint button integration
 * - Real-time updates via Supabase subscriptions
 * - Click to view project detail modal
 */

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { useWallet } from "@/hooks/useWallet";
import { useToast } from "@/hooks/use-toast";
import { 
  Calendar, 
  Users, 
  Heart, 
  Clock, 
  Twitter, 
  Globe, 
  MessageCircle,
  ExternalLink,
  Sparkles,
  TrendingUp
} from "lucide-react";
import { useNavigate } from "react-router-dom";

interface UpcomingProject {
  id: string;
  title: string;
  description: string;
  image_url: string;
  mint_date: string;
  total_supply: number;
  followers: number;
  is_live: boolean;
  contract_address?: string;
  custom_mint_url?: string;
  mint_price: number;
  currency: string;
  category?: string;
  featured: boolean;
  social_links?: {
    twitter?: string;
    discord?: string;
    website?: string;
  };
  minted_count?: number;
}

export function UpcomingProjects() {
  const [projects, setProjects] = useState<UpcomingProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState<UpcomingProject | null>(null);
  const [followedProjects, setFollowedProjects] = useState<Set<string>>(new Set());
  const [currentTime, setCurrentTime] = useState(Date.now());
  const { address } = useWallet();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Update current time every second for countdown
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch projects
  useEffect(() => {
    fetchProjects();

    // Set up real-time subscription
    const channel = supabase
      .channel('upcoming-projects-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'upcoming_projects'
        },
        () => {
          console.log('Upcoming projects changed, refetching...');
          fetchProjects();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Load followed projects from localStorage
  useEffect(() => {
    if (address) {
      const savedFollows = localStorage.getItem(`followed_projects_${address}`);
      if (savedFollows) {
        setFollowedProjects(new Set(JSON.parse(savedFollows)));
      }
    }
  }, [address]);

  const fetchProjects = async () => {
    try {
      const { data, error } = await supabase
        .from("upcoming_projects")
        .select("*")
        .order("featured", { ascending: false })
        .order("mint_date", { ascending: true })
        .limit(12);

      if (error) throw error;
      setProjects((data || []) as UpcomingProject[]);
    } catch (err) {
      console.error("Error fetching projects:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleFollow = async (projectId: string) => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to follow projects",
        variant: "destructive",
      });
      return;
    }

    const isFollowing = followedProjects.has(projectId);

    try {
      const project = projects.find(p => p.id === projectId);
      if (!project) return;

      const newFollowerCount = isFollowing 
        ? Math.max(0, project.followers - 1)
        : project.followers + 1;

      // Update database
      const { error } = await supabase
        .from('upcoming_projects')
        .update({ followers: newFollowerCount })
        .eq('id', projectId);

      if (error) throw error;

      // Update local state
      const newFollowed = new Set(followedProjects);
      if (isFollowing) {
        newFollowed.delete(projectId);
      } else {
        newFollowed.add(projectId);
      }
      setFollowedProjects(newFollowed);

      // Save to localStorage
      localStorage.setItem(
        `followed_projects_${address}`,
        JSON.stringify(Array.from(newFollowed))
      );

      // Update projects list
      setProjects(prev => prev.map(p => 
        p.id === projectId 
          ? { ...p, followers: newFollowerCount }
          : p
      ));

      toast({
        title: isFollowing ? "Unfollowed" : "Following!",
        description: isFollowing 
          ? `You unfollowed ${project.title}` 
          : `You're now following ${project.title}`,
      });
    } catch (error) {
      console.error('Error updating follow:', error);
      toast({
        title: "Error",
        description: "Failed to update follow status",
        variant: "destructive",
      });
    }
  };

  const getCountdown = (mintDate: string) => {
    const target = new Date(mintDate).getTime();
    const diff = target - currentTime;

    if (diff <= 0) {
      return { text: "Minting Now!", live: true };
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    if (days > 0) {
      return { text: `${days}d ${hours}h`, live: false };
    } else if (hours > 0) {
      return { text: `${hours}h ${minutes}m`, live: false };
    } else {
      return { text: `${minutes}m ${seconds}s`, live: false };
    }
  };

  const handleMintNow = (project: UpcomingProject) => {
    // Priority: custom_mint_url > contract_address route
    if (project.custom_mint_url) {
      console.log('Navigating to custom mint URL:', project.custom_mint_url);
      window.open(project.custom_mint_url, '_blank');
    } else if (project.contract_address) {
      console.log('Navigating to live mint page:', `/live/${project.contract_address}`);
      navigate(`/live/${project.contract_address}`);
    } else {
      console.log('No contract address or custom URL available for project:', project.title);
      toast({
        title: "Coming Soon",
        description: "Mint page will be available when the contract is deployed",
      });
    }
  };

  if (loading) {
    return (
      <section className="relative px-4 py-12 pb-16">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Coming to Lumio
          </h2>
          <p className="text-muted-foreground mt-2">
            Discover the next generation of NFT drops
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="aspect-[2.6/1] rounded-lg" />
          ))}
        </div>
      </section>
    );
  }

  if (projects.length === 0) {
    return (
      <section className="relative px-4 py-12 pb-16">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl flex items-center justify-center gap-2">
            <Sparkles className="w-8 h-8 text-primary" />
            Coming to Lumio
          </h2>
          <p className="text-muted-foreground mt-2">
            No upcoming projects yet. Check back soon for exciting NFT drops!
          </p>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="relative px-4 py-12 pb-16">
        {/* Header */}
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl flex items-center justify-center gap-2">
            <Sparkles className="w-8 h-8 text-primary" />
            Coming to Lumio
          </h2>
          <p className="text-muted-foreground mt-2">
            Discover the next generation of NFT drops • {projects.length} projects launching
          </p>
        </div>

        {/* Carousel */}
        <Carousel
          opts={{ align: "start", loop: true }}
          plugins={[
            Autoplay({
              delay: 4000,
              stopOnInteraction: true,
            }),
          ]}
          className="w-full"
        >
          <CarouselContent className="-ml-3">
            {projects.map((project) => {
              const countdown = project.mint_date ? getCountdown(project.mint_date) : null;
              const isFollowing = followedProjects.has(project.id);

              return (
                <CarouselItem
                  key={project.id}
                  className="
                    px-3
                    basis-full       
                    md:basis-1/2     
                    lg:basis-1/2     
                  "
                >
                  <div
                    className="
                      relative
                      aspect-[2.6/1]
                      rounded-xl
                      overflow-hidden
                      group
                      bg-gradient-to-br from-primary/5 to-accent/5
                      backdrop-blur-md
                      border-2
                      border-primary/20
                      transition-all
                      duration-500
                      shadow-lg
                      hover:shadow-2xl
                      hover:border-primary/40
                      cursor-pointer
                    "
                    onClick={() => setSelectedProject(project)}
                  >
                    {/* Badges */}
                    <div className="absolute top-4 left-4 z-20 flex gap-2">
                      {project.featured && (
                        <Badge className="bg-gradient-to-r from-yellow-500 to-orange-500 text-white border-0">
                          <TrendingUp className="w-3 h-3 mr-1" />
                          Featured
                        </Badge>
                      )}
                      {project.is_live && (
                        <Badge className="bg-green-500 text-white border-0 animate-pulse">
                          <span className="w-2 h-2 bg-white rounded-full mr-1 animate-ping" />
                          Live Now
                        </Badge>
                      )}
                      {project.category && (
                        <Badge variant="secondary" className="backdrop-blur-md bg-black/30 text-white border-0">
                          {project.category}
                        </Badge>
                      )}
                    </div>

                    {/* Background Image */}
                    <img
                      src={project.image_url || '/placeholder-project.png'}
                      alt={project.title}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                    />

                    {/* Gradient Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />

                    {/* Content */}
                    <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                      <div className="flex items-end justify-between">
                        <div className="flex-1">
                          <h3 className="text-xl font-bold drop-shadow-lg mb-2">
                            {project.title}
                          </h3>
                          <p className="text-sm text-gray-200 line-clamp-1 mb-3">
                            {project.description}
                          </p>

                          {/* Stats */}
                          <div className="flex flex-wrap gap-4 text-xs text-gray-300 mb-3">
                            {countdown && (
                              <div className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span className={countdown.live ? "text-green-400 font-bold" : ""}>
                                  {countdown.text}
                                </span>
                              </div>
                            )}
                            <div className="flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {project.total_supply?.toLocaleString()} supply
                            </div>
                            <div className="flex items-center gap-1">
                              <Heart className="w-3 h-3" />
                              {project.followers?.toLocaleString()} followers
                            </div>
                          </div>

                          {/* Price */}
                          <div className="text-sm font-semibold">
                            Mint: {project.mint_price} {project.currency}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-col gap-2 ml-4">
                          <Button
                            size="sm"
                            variant={isFollowing ? "secondary" : "default"}
                            className="backdrop-blur-md"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleFollow(project.id);
                            }}
                          >
                            <Heart className={`w-3 h-3 mr-1 ${isFollowing ? 'fill-current' : ''}`} />
                            {isFollowing ? 'Following' : 'Follow'}
                          </Button>
                          {(project.is_live || countdown?.live) && (
                            <Button
                              size="sm"
                              className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMintNow(project);
                              }}
                            >
                              Mint Now
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </CarouselItem>
              );
            })}
          </CarouselContent>

          {/* Navigation */}
          <CarouselPrevious className="left-2 md:left-4 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border-white/20" />
          <CarouselNext className="right-2 md:right-4 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border-white/20" />
        </Carousel>
      </section>

      {/* Project Detail Modal */}
      {selectedProject && (
        <Dialog open={!!selectedProject} onOpenChange={() => setSelectedProject(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl flex items-center gap-2">
                {selectedProject.title}
                {selectedProject.featured && (
                  <Badge className="bg-gradient-to-r from-yellow-500 to-orange-500">
                    Featured
                  </Badge>
                )}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              {/* Image */}
              <img
                src={selectedProject.image_url || '/placeholder-project.png'}
                alt={selectedProject.title}
                className="w-full h-64 object-cover rounded-lg"
              />

              {/* Description */}
              <p className="text-muted-foreground">{selectedProject.description}</p>

              {/* Details Grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <div className="text-sm text-muted-foreground flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Mint Date
                  </div>
                  <div className="font-semibold">
                    {selectedProject.mint_date 
                      ? new Date(selectedProject.mint_date).toLocaleString()
                      : 'TBA'}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-sm text-muted-foreground flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    Total Supply
                  </div>
                  <div className="font-semibold">
                    {selectedProject.total_supply?.toLocaleString()}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-sm text-muted-foreground">Mint Price</div>
                  <div className="font-semibold">
                    {selectedProject.mint_price} {selectedProject.currency}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-sm text-muted-foreground flex items-center gap-2">
                    <Heart className="w-4 h-4" />
                    Followers
                  </div>
                  <div className="font-semibold">
                    {selectedProject.followers?.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Social Links */}
              {selectedProject.social_links && (
                <div className="flex gap-2">
                  {selectedProject.social_links.twitter && (
                    <Button
                      variant="outline"
                      size="sm"
                      asChild
                    >
                      <a
                        href={selectedProject.social_links.twitter}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Twitter className="w-4 h-4 mr-2" />
                        Twitter
                      </a>
                    </Button>
                  )}
                  {selectedProject.social_links.discord && (
                    <Button
                      variant="outline"
                      size="sm"
                      asChild
                    >
                      <a
                        href={selectedProject.social_links.discord}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="w-4 h-4 mr-2" />
                        Discord
                      </a>
                    </Button>
                  )}
                  {selectedProject.social_links.website && (
                    <Button
                      variant="outline"
                      size="sm"
                      asChild
                    >
                      <a
                        href={selectedProject.social_links.website}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Globe className="w-4 h-4 mr-2" />
                        Website
                      </a>
                    </Button>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2 pt-4">
                <Button
                  className="flex-1"
                  variant={followedProjects.has(selectedProject.id) ? "secondary" : "default"}
                  onClick={() => handleFollow(selectedProject.id)}
                >
                  <Heart className={`w-4 h-4 mr-2 ${followedProjects.has(selectedProject.id) ? 'fill-current' : ''}`} />
                  {followedProjects.has(selectedProject.id) ? 'Following' : 'Follow Project'}
                </Button>

                {(selectedProject.custom_mint_url || selectedProject.contract_address) && (
                  <Button
                    className="flex-1 bg-gradient-to-r from-primary to-accent"
                    onClick={() => handleMintNow(selectedProject)}
                  >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    {selectedProject.is_live ? 'Mint Now' : 'View Mint Page'}
                  </Button>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
