import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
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
              isLive: p.is_live,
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
    <section className="relative py-20 px-4 sm:px-8">
      {/* Header */}
      <div className="text-left mb-10">
        <h2 className="text-3xl font-bold text-foreground tracking-tight">Coming to Lumio</h2>
        <p className="text-muted-foreground mt-2">Discover the next generation of NFT drops</p>
      </div>

      {/* Project Banners */}
      <div className="flex flex-col space-y-6">
        {upcomingProjects.map((project) => (
          <div
            key={project.id}
            className="relative h-[300px] sm:h-[400px] lg:h-[512px] rounded-2xl overflow-hidden group border border-white/10 backdrop-blur-md bg-white/5 shadow-lg hover:shadow-xl transition-all duration-500"
          >
            {/* Banner Image */}
            <img
              src={project.image}
              alt={project.title}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />

            {/* Overlay gradient */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

            {/* Always-visible title */}
            <div className="absolute bottom-5 left-6 text-white">
              <h3 className="text-2xl font-semibold">{project.title}</h3>
            </div>

            {/* Hidden content that appears on hover */}
            <div className="absolute bottom-[-40%] left-0 w-full bg-black/70 backdrop-blur-md text-white p-6 rounded-t-2xl transition-all duration-500 ease-out group-hover:bottom-0">
              <p className="text-sm mb-3">{project.description}</p>
              <div className="flex flex-wrap gap-6 text-xs sm:text-sm text-gray-300 mb-4">
                <span>Mint: {project.mintDate}</span>
                <span>Supply: {project.totalSupply?.toLocaleString()}</span>
                <span>Followers: {project.followers?.toLocaleString()}</span>
              </div>
              <Button variant="secondary" className="bg-white/20 hover:bg-white/30 text-white">
                View Project
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
