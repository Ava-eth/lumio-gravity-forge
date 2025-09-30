import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink } from "lucide-react";

export function Spotlight() {
  return (
    <section className="relative py-16 bg-gradient-to-b from-background via-primary/5 to-background w-full">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-accent/10 pointer-events-none" />
      <div className="absolute top-10 left-10 w-96 h-96 bg-primary/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-96 h-96 bg-accent/20 rounded-full blur-3xl pointer-events-none" />

      {/* Static 3-column grid */}
      <div className="w-full px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left Card */}
          <Card className="overflow-hidden border-2 hover:border-primary transition-all hover:shadow-2xl hover:scale-[1.02]">
            <div className="relative h-[35rem]">
              <img
                src="https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=800&q=80"
                alt="Cosmic Dreamscapes"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <Badge className="absolute top-4 left-4">Digital Art</Badge>
              <div className="absolute bottom-0 p-6 text-white">
                <h3 className="text-2xl font-bold">Cosmic Dreamscapes</h3>
                <p className="text-sm text-white/80 mb-3">
                  Surreal digital landscapes bending reality.
                </p>
                <Button variant="secondary" size="sm" className="gap-2">
                  View Project <ExternalLink className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>

          {/* Middle Card Split into 2 horizontal halves */}
          <div className="flex flex-col gap-6">
            {/* Top Half */}
            <Card className="overflow-hidden border-2 hover:border-primary transition-all hover:shadow-2xl hover:scale-[1.02] flex-1">
              <div className="relative h-[17rem]">
                <img
                  src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&q=80"
                  alt="Neon Genesis"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <Badge className="absolute top-4 left-4">Cyberpunk</Badge>
                <div className="absolute bottom-0 p-4 text-white">
                  <h3 className="text-lg font-bold">Neon Genesis</h3>
                  <p className="text-xs text-white/80 mb-2">
                    Cyberpunk-inspired neon vibes.
                  </p>
                </div>
              </div>
            </Card>

            {/* Bottom Half */}
            <Card className="overflow-hidden border-2 hover:border-primary transition-all hover:shadow-2xl hover:scale-[1.02] flex-1">
              <div className="relative h-[17rem]">
                <img
                  src="https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=800&q=80"
                  alt="Abstract Dimensions"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <Badge className="absolute top-4 left-4">Abstract</Badge>
                <div className="absolute bottom-0 p-4 text-white">
                  <h3 className="text-lg font-bold">Abstract Dimensions</h3>
                  <p className="text-xs text-white/80 mb-2">
                    Geometric patterns & infinite possibilities.
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Card */}
          <Card className="overflow-hidden border-2 hover:border-primary transition-all hover:shadow-2xl hover:scale-[1.02]">
            <div className="relative h-[35rem]">
              <img
                src="https://images.unsplash.com/photo-1635236066411-8cfe80d05667?w=800&q=80"
                alt="Ethereal Beings"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <Badge className="absolute top-4 left-4">Fantasy</Badge>
              <div className="absolute bottom-0 p-6 text-white">
                <h3 className="text-2xl font-bold">Ethereal Beings</h3>
                <p className="text-sm text-white/80 mb-3">
                  Mystical otherworldly creatures & realms.
                </p>
                <Button variant="secondary" size="sm" className="gap-2">
                  View Project <ExternalLink className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}
