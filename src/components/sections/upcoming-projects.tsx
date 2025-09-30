import { useState, useEffect } from "react";
import { Calendar, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProjectCard } from "@/components/ui/project-card";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";
import { supabase } from "@/integrations/supabase/client";
import nft1 from "@/assets/nft-1.jpg";
import nft2 from "@/assets/nft-2.jpg";
import nft3 from "@/assets/nft-3.jpg";
import nft4 from "@/assets/nft-4.jpg";
// Fallback projects in case database is empty
const fallbackProjects = [{
  id: '1',
  image: nft1,
  title: "CyberPunks Genesis",
  description: "A collection of 10,000 unique cyberpunk-themed characters living in a dystopian future on Gravity blockchain.",
  mintDate: "Dec 15, 2024",
  totalSupply: 10000,
  followers: 8420,
  isLive: true
}, {
  id: '2',
  image: nft2,
  title: "Abstract Dimensions",
  description: "Explore geometric patterns and abstract art forms that transcend reality in this unique NFT collection.",
  mintDate: "Dec 20, 2024",
  totalSupply: 5000,
  followers: 3250
}, {
  id: '3',
  image: nft3,
  title: "Mystical Guardians",
  description: "Magical creatures and guardians from an enchanted realm, each with unique powers and abilities.",
  mintDate: "Dec 25, 2024",
  totalSupply: 7500,
  followers: 6180
}, {
  id: '4',
  image: nft4,
  title: "Cosmic Voyagers",
  description: "Journey through space with these interstellar travelers, exploring galaxies far beyond our imagination.",
  mintDate: "Jan 1, 2025",
  totalSupply: 8000,
  followers: 4920
}, 
                         
                         
     {
  id: '5',
  image: nft4,
  title: "Cosmic Voyagers",
  description: "Journey through space with these interstellar travelers, exploring galaxies far beyond our imagination.",
  mintDate: "Jan 1, 2025",
  totalSupply: 8000,
  followers: 4920
},  {
  id: '6',
  image: nft4,
  title: "Cosmic Voyagers",
  description: "Journey through space with these interstellar travelers, exploring galaxies far beyond our imagination.",
  mintDate: "Jan 1, 2025",
  totalSupply: 8000,
  followers: 4920
}];

export function UpcomingProjects() {
  const [upcomingProjects, setUpcomingProjects] = useState(fallbackProjects);

  useEffect(() => {
    const fetchUpcomingProjects = async () => {
      try {
        const { data, error } = await supabase
          .from('upcoming_projects')
          .select('*')
          .order('featured', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(8);

        if (error) throw error;
        
        if (data && data.length > 0) {
          // Map database projects to component format
          const mappedProjects = data.map(project => ({
            id: project.id,
            image: project.image_url || nft1,
            title: project.title,
            description: project.description || '',
            mintDate: project.mint_date ? new Date(project.mint_date).toLocaleDateString() : 'TBA',
            totalSupply: project.total_supply,
            followers: project.followers,
            isLive: project.is_live
          }));
          setUpcomingProjects(mappedProjects);
        }
      } catch (error) {
        console.error('Error fetching upcoming projects:', error);
        // Keep fallback projects on error
      }
    };

    fetchUpcomingProjects();
  }, []);
  return <section className="py-16 bg-lumio-surface/30">
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold mb-2">
              Upcoming{" "}
              <span className="bg-gradient-to-r from-lumio-secondary to-lumio-accent bg-clip-text text-transparent">
                Projects
              </span>
            </h2>
            <p className="text-muted-foreground">Get ready for the next wave of NFT collections</p>
          </div>
          
          
        </div>

        {/* Projects Carousel */}
        <Carousel opts={{
        align: "start",
        loop: true
      }} plugins={[Autoplay({
        delay: 3000
      })]} className="w-full">
         <CarouselContent>
  {upcomingProjects.map((project) => (
    <CarouselItem
      key={project.id}
      className="sm:basis-1/2 md:basis-1/3 lg:basis-1/4 xl:basis-1/5"
    >
      <ProjectCard
        image={project.image}
        title={project.title}
        description={project.description}
        mintDate={project.mintDate}
        totalSupply={project.totalSupply}
        followers={project.followers}
        isLive={project.isLive}
      />
    </CarouselItem>
  ))}
</CarouselContent>

          <CarouselPrevious />
          <CarouselNext />
        </Carousel>

        {/* Call to Action */}
        <div className="mt-12 text-center">
          
        </div>
      </div>
    </section>;
}
