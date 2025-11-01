import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Calendar, Clock, Heart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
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

export function UpcomingProjectsCarousel() {
  const [projects, setProjects] = useState<UpcomingProject[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(Date.now());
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
      .channel("upcoming-projects-carousel-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "upcoming_projects",
        },
        () => {
          fetchProjects();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchProjects = async () => {
    try {
      // First try to fetch featured projects
      let { data, error } = await supabase
        .from("upcoming_projects")
        .select("*")
        .eq("featured", true)
        .order("mint_date", { ascending: true })
        .limit(6);

      if (error) throw error;
      
      // If no featured projects, fetch any upcoming projects
      if (!data || data.length === 0) {
        const fallbackQuery = await supabase
          .from("upcoming_projects")
          .select("*")
          .order("mint_date", { ascending: true })
          .limit(6);
        
        if (fallbackQuery.error) throw fallbackQuery.error;
        data = fallbackQuery.data;
      }
      
      setProjects(data || []);
    } catch (error) {
      console.error("Error fetching upcoming projects:", error);
      setProjects([]);
    } finally {
      setLoading(false);
    }
  };

  // Auto-advance carousel
  useEffect(() => {
    if (projects.length === 0) return;
    
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % projects.length);
    }, 5000);
    
    return () => clearInterval(timer);
  }, [projects.length]);

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % projects.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + projects.length) % projects.length);
  };

  const getCountdown = (mintDate: string) => {
    const diff = new Date(mintDate).getTime() - currentTime;
    
    if (diff <= 0) return "Live Now!";
    
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
    return `${minutes}m ${seconds}s`;
  };

  const handleProjectClick = (project: UpcomingProject) => {
    if (project.is_live && project.contract_address) {
      navigate(`/live/${project.contract_address}`);
    } else if (project.custom_mint_url) {
      window.open(project.custom_mint_url, "_blank");
    }
  };

  if (loading) {
    return (
      <section className="relative mb-12 px-4 sm:px-6 lg:px-8 pt-8 md:pt-12">
        <div className="flex items-center justify-center py-20">
          <div className="animate-pulse text-muted-foreground">Loading upcoming projects...</div>
        </div>
      </section>
    );
  }

  if (projects.length === 0) {
    return null;
  }

  return (
    <section className="relative mb-12 px-4 sm:px-6 lg:px-8 pt-8 md:pt-12">
      {/* Section Title */}
      <div className="mb-6 text-center">
        <h2 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent flex items-center justify-center gap-3">
          <Calendar className="w-8 h-8 text-primary" />
          Upcoming Collections
        </h2>
        <p className="text-muted-foreground mt-2">Featured projects launching soon</p>
      </div>

      <div className="relative rounded-2xl overflow-hidden">
        <div className="relative h-[400px] md:h-[500px]">
          {projects.map((project, index) => {
            const countdown = getCountdown(project.mint_date);
            const isLive = countdown === "Live Now!";
            
            return (
              <div
                key={project.id}
                className={`absolute inset-0 transition-opacity duration-1000 ${
                  index === currentSlide ? "opacity-100" : "opacity-0"
                }`}
              >
                {/* Background Image */}
                <div className="absolute inset-0">
                  <img 
                    src={project.image_url} 
                    alt={project.title} 
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
                </div>

                {/* Hover Content - Bottom Left */}
                <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8 lg:p-10 text-white opacity-0 hover:opacity-100 transition-opacity duration-300 bg-gradient-to-t from-black/95 via-black/80 to-transparent cursor-pointer"
                  onClick={() => handleProjectClick(project)}
                >
                  {/* Status Badge */}
                  <div className="flex items-center gap-3 mb-3">
                    {isLive ? (
                      <span className="inline-block bg-green-500 text-white text-xs font-semibold px-3 py-1.5 rounded-full animate-pulse">
                        🔴 Live Now
                      </span>
                    ) : (
                      <span className="inline-block bg-blue-500 text-white text-xs font-semibold px-3 py-1.5 rounded-full">
                        Upcoming
                      </span>
                    )}
                    {project.category && (
                      <span className="inline-block bg-purple-500/20 backdrop-blur text-white text-xs font-semibold px-3 py-1.5 rounded-full border border-purple-500/50">
                        {project.category}
                      </span>
                    )}
                  </div>

                  {/* Title */}
                  <h2 className="text-2xl md:text-4xl lg:text-5xl font-bold mb-2">{project.title}</h2>

                  {/* Stats Row */}
                  <div className="flex items-center gap-4 md:gap-6 mb-4 text-sm md:text-base opacity-90">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 md:w-5 md:h-5" />
                      <span className={isLive ? "text-green-400 font-semibold" : ""}>
                        {countdown}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 md:w-5 md:h-5" />
                      <span>{project.total_supply.toLocaleString()} supply</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Heart className="w-4 h-4 md:w-5 md:h-5" />
                      <span>{project.followers || 0} followers</span>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-sm md:text-base lg:text-lg opacity-80 mb-4 md:mb-6 leading-relaxed max-w-2xl">
                    {project.description}
                  </p>

                  {/* Price & CTA */}
                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="text-2xl md:text-3xl font-bold text-blue-400">
                      {project.mint_price} {project.currency}
                    </div>
                    <button
                      className={`${
                        isLive 
                          ? "bg-green-600 hover:bg-green-700" 
                          : "bg-blue-600 hover:bg-blue-700"
                      } text-white text-sm md:text-base font-semibold px-6 py-2.5 md:px-8 md:py-3 rounded-lg transition-all transform hover:scale-105 shadow-lg inline-flex items-center gap-2`}
                    >
                      {isLive ? "Mint Now" : "View Details"}
                      <span>→</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Navigation Buttons */}
        <button
          onClick={prevSlide}
          className="absolute left-2 md:left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 md:p-3 rounded-full transition-all z-30"
          aria-label="Previous slide"
        >
          <ChevronLeft className="w-5 h-5 md:w-6 md:h-6" />
        </button>
        <button
          onClick={nextSlide}
          className="absolute right-2 md:right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 md:p-3 rounded-full transition-all z-30"
          aria-label="Next slide"
        >
          <ChevronRight className="w-5 h-5 md:w-6 md:h-6" />
        </button>

        {/* Dots Indicator */}
        <div className="absolute bottom-4 md:bottom-6 left-1/2 -translate-x-1/2 flex gap-2 z-30">
          {projects.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentSlide(index)}
              className={`h-2 md:h-3 rounded-full transition-all ${
                index === currentSlide ? "bg-white w-6 md:w-8" : "bg-white/50 w-2 md:w-3"
              }`}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
