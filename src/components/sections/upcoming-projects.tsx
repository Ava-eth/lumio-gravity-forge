import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";
import { supabase } from "@/integrations/supabase/client";
import nft1 from "@/assets/nft-1.jpg";
import nft2 from "@/assets/nft-2.jpg";
import nft3 from "@/assets/nft-3.jpg";
import nft4 from "@/assets/nft-4.jpg";

const fallbackProjects = [
  {
    id: "1",
    image: nft1,
    title: "CyberPunks Genesis",
    description: "10,000 cyberpunk characters in a dystopian future.",
    mintDate: "Dec 15, 2024",
    totalSupply: 10000,
    followers: 8420,
  },
  {
    id: "2",
    image: nft2,
    title: "Abstract Dimensions",
    description: "Geometric patterns & abstract art forms beyond reality.",
    mintDate: "Dec 20, 2024",
    totalSupply: 5000,
    followers: 3250,
  },
  {
    id: "3",
    image: nft3,
    title: "Mystical Guardians",
    description: "Magical creatures guarding enchanted realms.",
    mintDate: "Dec 25, 2024",
    totalSupply: 7500,
    followers: 6180,
  },
  {
    id: "4",
    image: nft4,
    title: "Cosmic Voyagers",
    description: "Interstellar travelers exploring distant galaxies.",
    mintDate: "Jan 1, 2026",
    totalSupply: 8000,
    followers: 4920,
  },
];

export function UpcomingProjects() {
  const [upcomingProjects, setUpcomingProjects] = useState(fallbackProjects);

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
              image: p.image_url || nft1,
              title: p.title,
              description: p.description || "",
              mintDate: p.mint_date ? new Date(p.mint_date).toLocaleDateString() : "TBA",
              totalSupply: p.total_supply,
              followers: p.followers,
            })),
          );
        }
      } catch (err) {
        console.error("Error fetching projects:", err);
      }
    };
    fetchProjects();
  }, []);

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
                lg:basis-1/3     /* PC: 3 banners */
              "
            >
              <div
                className="
                  relative
                  aspect-[2.5/1]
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
