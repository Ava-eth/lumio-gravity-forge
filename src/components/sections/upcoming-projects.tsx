/**
 * DEPRECATED: Use upcoming-projects-enhanced.tsx instead
 * This is kept for backward compatibility only
 */

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";

export function UpcomingProjects() {
  const [upcomingProjects, setUpcomingProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const { data, error } = await supabase
          .from("upcoming_projects")
          .select("*")
          .order("featured", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(8);

        if (error) throw error;

        if (data?.length) {
          setUpcomingProjects(
            data.map((p) => ({
              id: p.id,
              image: p.image_url,
              title: p.title,
              description: p.description || "",
              mintDate: p.mint_date ? new Date(p.mint_date).toLocaleDateString() : "TBA",
              totalSupply: p.total_supply,
              followers: p.followers,
            })),
          );
        } else {
          setUpcomingProjects([]);
        }
      } catch (err) {
        console.error("Error fetching projects:", err);
        setUpcomingProjects([]);
      } finally {
        setLoading(false);
      }
    };
    fetchProjects();
  }, []);

  // If loading, show shimmer
  if (loading) {
    return (
      <section className="relative px-4 py-12 pb-16">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Coming to Lumio</h2>
          <p className="text-muted-foreground mt-2">Discover the next generation of NFT drops</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="aspect-[2.6/1] rounded-lg" />
          ))}
        </div>
      </section>
    );
  }

  // If no projects, hide the section entirely
  if (upcomingProjects.length === 0) {
    return null;
  }

  return (
    <section className="relative px-4 py-12 pb-16">
      {/* Header */}
      <div className="text-center mb-10">
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Coming to Lumio</h2>
        <p className="text-muted-foreground mt-2">Discover the next generation of NFT drops</p>
      </div>

      {/* Carousel */}
      <Carousel
        opts={{ align: "start", loop: true }}
        plugins={[
          Autoplay({
            delay: 3000,
            stopOnInteraction: false,
          }),
        ]}
        className="w-full"
      >
        <CarouselContent className="-ml-3">
          {upcomingProjects.map((project) => (
            <CarouselItem
              key={project.id}
              className="
                px-3
                basis-full       /* Mobile: 1 banner */
                md:basis-1/2     /* Tablet: 2 banners */
                lg:basis-1/2     /* PC: 3 banners */
              "
            >
              <div
                className="
                  relative
                  aspect-[2.6/1]
                  rounded-lg        /* FIX: Reduced border radius */
                  overflow-hidden
                  group
                  bg-blue/5
                  backdrop-blur-md
                  border
                  border-blue/220
                  transition-all
                  duration-500
                  shadow-md
                  hover:shadow-2xl
                "
              >
                {/* Background Image */}
                <img
                  src={project.image}
                  alt={project.title}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />

                {/* Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />

                {/* Title */}
                <div className="absolute bottom-6 left-6 text-white">
                  <h3 className="text-lg sm:text-xl font-semibold drop-shadow-lg">{project.title}</h3>
                </div>

                {/* Hover Info */}
                <div
                  className="
                    absolute bottom-[-100%] left-0 w-full  /* FIX: Changed from -70% to -100% to hide */
                    bg-black/70 backdrop-blur-md text-white p-5 
                    rounded-t-lg                            /* FIX: Reduced border radius */
                    transition-all duration-500 ease-out 
                    group-hover:bottom-0
                  "
                >
                  <p className="text-sm mb-3 line-clamp-2">{project.description}</p>
                  <div className="flex flex-wrap gap-4 text-xs text-gray-300 mb-4">
                    <span>Mint: {project.mintDate}</span>
                    <span>Supply: {project.totalSupply?.toLocaleString()}</span>
                    <span>Followers: {project.followers?.toLocaleString()}</span>
                  </div>
                  <Button className="bg-white/20 hover:bg-white/30 text-white text-xs px-4 py-1">View Project</Button>
                </div>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>

        {/* Navigation */}
        <CarouselPrevious className="left-2 md:left-4 bg-white/10 hover:bg-white/20 text-white" />
        <CarouselNext className="right-2 md:right-4 bg-white/10 hover:bg-white/20 text-white" />
      </Carousel>
    </section>
  );
}
