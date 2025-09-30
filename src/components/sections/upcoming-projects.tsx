import { useState, useEffect } from "react";
import { ProjectCard } from "@/components/ui/project-card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";
import { supabase } from "@/integrations/supabase/client";
import nft1 from "@/assets/nft-1.jpg";
import nft2 from "@/assets/nft-2.jpg";
import nft3 from "@/assets/nft-3.jpg";
import nft4 from "@/assets/nft-4.jpg";

// Richer fallback projects
const fallbackProjects = [
  {
    id: "1",
    image: nft1,
    title: "CyberPunks Genesis",
    description: "10,000 cyberpunk characters in a dystopian future.",
    mintDate: "Dec 15, 2024",
    totalSupply: 10000,
    followers: 8420,
    isLive: true,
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
    mintDate: "Jan 1, 2025",
    totalSupply: 8000,
    followers: 4920,
  },
  {
    id: "5",
    image: nft1,
    title: "Pixel Realms",
    description: "8-bit inspired fantasy warriors & landscapes.",
    mintDate: "Jan 5, 2025",
    totalSupply: 6000,
    followers: 3120,
  },
  {
    id: "6",
    image: nft2,
    title: "NeoTokyo Streets",
    description: "A gritty neon-lit NFT experience.",
    mintDate: "Jan 12, 2025",
    totalSupply: 9000,
    followers: 7050,
  },
  {
    id: "7",
    image: nft3,
    title: "DreamWeavers",
    description: "Surreal dream-inspired generative art NFTs.",
    mintDate: "Jan 20, 2025",
    totalSupply: 4500,
    followers: 2890,
  },
  {
    id: "8",
    image: nft4,
    title: "Lunar Colony",
    description: "Life on the Moon, in collectible NFT format.",
    mintDate: "Feb 1, 2025",
    totalSupply: 10000,
    followers: 6300,
  },
];

// Black & white partner logos
const partners = [
  "https://upload.wikimedia.org/wikipedia/commons/a/a6/Logo_NIKE.svg",
  "https://upload.wikimedia.org/wikipedia/commons/0/08/Netflix_2015_logo.svg",
  "https://upload.wikimedia.org/wikipedia/commons/4/44/Microsoft_logo.svg",
  "https://upload.wikimedia.org/wikipedia/commons/5/51/IBM_logo.svg",
  "https://upload.wikimedia.org/wikipedia/commons/2/2f/Google_2015_logo.svg",
  "https://upload.wikimedia.org/wikipedia/commons/f/fa/Apple_logo_black.svg",
  "https://upload.wikimedia.org/wikipedia/commons/4/4f/Tesla_logo.png",
  "https://upload.wikimedia.org/wikipedia/commons/7/7e/Spotify_logo_with_text.svg",
  "https://upload.wikimedia.org/wikipedia/commons/5/53/PayPal_2014_logo.png",
  "https://upload.wikimedia.org/wikipedia/commons/1/19/Shopify_logo_2022.svg",
];

export function UpcomingProjects() {
  const [upcomingProjects, setUpcomingProjects] = useState(fallbackProjects);

  useEffect(() => {
    const fetchUpcomingProjects = async () => {
      try {
        const { data, error } = await supabase
          .from("upcoming_projects")
          .select("*")
          .order("featured", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(8);

        if (error) throw error;

        if (data && data.length > 0) {
          const mappedProjects = data.map((project) => ({
            id: project.id,
            image: project.image_url || nft1,
            title: project.title,
            description: project.description || "",
            mintDate: project.mint_date
              ? new Date(project.mint_date).toLocaleDateString()
              : "TBA",
            totalSupply: project.total_supply,
            followers: project.followers,
            isLive: project.is_live,
          }));
          setUpcomingProjects(mappedProjects);
        }
      } catch (error) {
        console.error("Error fetching upcoming projects:", error);
      }
    };

    fetchUpcomingProjects();
  }, []);

  return (
    <section className="bg-lumio-surface/30 py-12">
      {/* Header */}
      <div className="w-full text-center mb-10 px-4">
        <h2 className="text-3xl font-bold mb-2">
          Upcoming{" "}
          <span className="bg-gradient-to-r from-lumio-secondary to-lumio-accent bg-clip-text text-transparent">
            Projects
          </span>
        </h2>
        <p className="text-muted-foreground">
          Get ready for the next wave of NFT collections
        </p>
      </div>

      {/* Projects Carousel */}
      <div className="w-full px-2 sm:px-4">
        <Carousel
          opts={{
            align: "start",
            loop: true,
          }}
          plugins={[
            Autoplay({
              delay: 3000,
            }),
          ]}
          className="w-full"
        >
          <CarouselContent className="-ml-4">
            {upcomingProjects.map((project) => (
              <CarouselItem
                key={project.id}
                className="pl-4 basis-full sm:basis-1/2 md:basis-1/3 lg:basis-1/4 xl:basis-1/5"
              >
                <ProjectCard {...project} />
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious />
          <CarouselNext />
        </Carousel>
      </div>

      {/* Partners Carousel */}
      <div className="w-full mt-16 px-2 sm:px-4">
        <Carousel
          opts={{
            align: "end",
            loop: true,
            direction: "rtl", // opposite direction
          }}
          plugins={[
            Autoplay({
              delay: 2000,
            }),
          ]}
          className="w-full"
        >
          <CarouselContent className="-ml-4 items-center">
            {partners.map((logo, index) => (
              <CarouselItem
                key={index}
                className="pl-4 basis-1/3 sm:basis-1/4 md:basis-1/6 lg:basis-1/8 flex justify-center"
              >
                <img
                  src={logo}
                  alt={`Partner ${index + 1}`}
                  className="h-10 w-auto object-contain grayscale opacity-70 hover:opacity-100 transition"
                />
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      </div>
    </section>
  );
}
