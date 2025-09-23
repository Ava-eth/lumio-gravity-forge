import { Calendar, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProjectCard } from "@/components/ui/project-card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";
import nft1 from "@/assets/nft-1.jpg";
import nft2 from "@/assets/nft-2.jpg";
import nft3 from "@/assets/nft-3.jpg";
import nft4 from "@/assets/nft-4.jpg";
const upcomingProjects = [{
  id: 1,
  image: nft1,
  title: "CyberPunks Genesis",
  description: "A collection of 10,000 unique cyberpunk-themed characters living in a dystopian future on Gravity blockchain.",
  mintDate: "Dec 15, 2024",
  totalSupply: 10000,
  followers: 8420,
  isLive: true
}, {
  id: 2,
  image: nft2,
  title: "Abstract Dimensions",
  description: "Explore geometric patterns and abstract art forms that transcend reality in this unique NFT collection.",
  mintDate: "Dec 20, 2024",
  totalSupply: 5000,
  followers: 3250
}, {
  id: 3,
  image: nft3,
  title: "Mystical Guardians",
  description: "Magical creatures and guardians from an enchanted realm, each with unique powers and abilities.",
  mintDate: "Dec 25, 2024",
  totalSupply: 7500,
  followers: 6180
}, {
  id: 4,
  image: nft4,
  title: "Cosmic Voyagers",
  description: "Journey through space with these interstellar travelers, exploring galaxies far beyond our imagination.",
  mintDate: "Jan 1, 2025",
  totalSupply: 8000,
  followers: 4920
}];
export function UpcomingProjects() {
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
            <p className="text-muted-foreground">Get ready for the next wave of amazing NFT collections</p>
          </div>
          
          <Button variant="outline" className="mt-4 lg:mt-0 border-lumio-secondary text-lumio-secondary hover:bg-lumio-secondary hover:text-background">
            View All Projects
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>

        {/* Projects Carousel */}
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
          <CarouselContent>
            {upcomingProjects.map((project) => (
              <CarouselItem key={project.id} className="md:basis-1/2 lg:basis-1/3">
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