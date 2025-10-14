import { useRef } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, ArrowRight, ArrowLeft } from "lucide-react";

export function Spotlight() {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const scrollAmount = scrollRef.current.clientWidth * 0.9;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  return (
    <section className="relative py-16">
      <div className="w-full px-4 sm:px-6 lg:px-8 relative z-10">
        {/* === Desktop Grid === */}
        <div className="hidden md:grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left Card */}
          <Card className="overflow-hidden border-2 hover:border-primary transition-all hover:shadow-2xl hover:scale-[1.02]">
            <div className="relative h-[35rem]">
              <img src="https://imgur.com/8lWIraQ.gif" alt="Featured" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <Badge className="absolute top-4 left-4">Featured</Badge>
              <div className="absolute bottom-0 p-6 text-white">
                <h3 className="text-2xl font-bold">Join Us</h3>
                <p className="text-sm text-white/80 mb-3">become a creator or collector to earn rewards.</p>
                <Button variant="secondary" size="sm" className="gap-2">
                  Join Now <ExternalLink className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>

          {/* Middle Card Split */}
          <div className="flex flex-col gap-2">
            <Card className="overflow-hidden border-2 hover:border-primary transition-all hover:shadow-2xl hover:scale-[1.02] flex-1">
              <div className="relative h-[17rem]">
                <img
                  src="https://i.imgur.com/mRFMbTG.gif"
                  alt=".G domain NFts"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <Badge className="absolute top-4 left-4">Domains</Badge>
                <div className="absolute bottom-0 p-4 text-white">
                  <h3 className="text-lg font-bold">.G domain NFts</h3>
                  <p className="text-xs text-white/80 mb-2">Coming Q3 2026.</p>
                </div>
              </div>
            </Card>

            <Card className="overflow-hidden border-2 hover:border-primary transition-all hover:shadow-2xl hover:scale-[1.02] flex-1">
              <div className="relative h-[17rem]">
                <img
                  src="https://imgur.com/eu6fhdP.png"
                  alt="Abstract Dimensions"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <Badge className="absolute top-4 left-4">Abstract</Badge>
                <div className="absolute bottom-0 p-4 text-white">
                  <h3 className="text-lg font-bold">Abstract Dimensions</h3>
                  <p className="text-xs text-white/80 mb-2">Geometric patterns & infinite possibilities.</p>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Card */}
          <Card className="overflow-hidden border-2 hover:border-primary transition-all hover:shadow-2xl hover:scale-[1.02]">
            <div className="relative h-[35rem]">
              <img
                src="https://i.imgur.com/H1yanNv.gif"
                alt="Join Our Creators"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <Badge className="absolute top-4 left-4">Rewards</Badge>
              <div className="absolute bottom-0 p-6 text-white">
                <h3 className="text-2xl font-bold">Become A Creator</h3>
                <p className="text-sm text-white/80 mb-3">Earn Platform commission and trade fees.</p>
                <Button variant="secondary" size="sm" className="gap-2">
                  Launch <ExternalLink className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>
        </div>

        {/* === Mobile Carousel === */}
        <div className="md:hidden relative">
          <div ref={scrollRef} className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar">
            {[
              // All cards reused as slides
              {
                title: "Join Us",
                subtitle: "become a creator or collector to earn rewards.",
                badge: "Featured",
                image: "https://imgur.com/8lWIraQ.gif",
                button: "Join Now",
              },
              {
                title: ".G domain NFts",
                subtitle: "Coming Q3 2026.",
                badge: "Domains",
                image: "https://i.imgur.com/mRFMbTG.gif",
              },
              {
                title: "Abstract Dimensions",
                subtitle: "Geometric patterns & infinite possibilities.",
                badge: "Abstract",
                image: "https://imgur.com/eu6fhdP.png",
              },
              {
                title: "Become A Creator",
                subtitle: "Earn Platform commission and trade fees.",
                badge: "Rewards",
                image: "https://i.imgur.com/H1yanNv.gif",
                button: "Launch",
              },
            ].map((item, idx) => (
              <div key={idx} className="snap-center shrink-0 w-[85%]">
                <Card className="overflow-hidden border-2 hover:border-primary transition-all hover:shadow-2xl hover:scale-[1.02]">
                  <div className="relative h-[30rem]">
                    <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <Badge className="absolute top-4 left-4">{item.badge}</Badge>
                    <div className="absolute bottom-0 p-6 text-white">
                      <h3 className="text-2xl font-bold">{item.title}</h3>
                      <p className="text-sm text-white/80 mb-3">{item.subtitle}</p>
                      {item.button && (
                        <Button variant="secondary" size="sm" className="gap-2">
                          {item.button} <ExternalLink className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              </div>
            ))}
          </div>

          {/* Arrow Buttons */}
          <button
            onClick={() => scroll("left")}
            className="absolute top-1/2 left-2 -translate-y-1/2 bg-black/60 p-2 rounded-full hover:bg-black transition"
          >
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>
          <button
            onClick={() => scroll("right")}
            className="absolute top-1/2 right-2 -translate-y-1/2 bg-black/60 p-2 rounded-full hover:bg-black transition"
          >
            <ArrowRight className="w-5 h-5 text-white" />
          </button>
        </div>
      </div>
    </section>
  );
}
