import { useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Rocket, Users, Shield, Zap, Target, Heart } from "lucide-react";

const sections = [
  { id: "intro", label: "About LUMIO" },
  { id: "mission", label: "Our Mission" },
  { id: "values", label: "Built With Purpose" },
  { id: "features", label: "What We Offer" },
  { id: "community", label: "Join Our Community" },
];

const About = () => {
  const [activeSection, setActiveSection] = useState("intro");

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      <main className="flex flex-1 container mx-auto px-6 py-12 gap-10">
        {/* Sidebar */}
        <aside className="hidden md:block w-64 border-r border-border pr-4 sticky top-24 self-start">
          <nav className="space-y-2">
            {sections.map((section) => (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id)}
                className={`block w-full text-left px-3 py-2 rounded-md transition-colors font-medium ${
                  activeSection === section.id
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-primary"
                }`}
              >
                {section.label}
              </button>
            ))}
          </nav>
        </aside>

        {/* Dynamic Content */}
        <div className="flex-1">
          {activeSection === "intro" && (
            <section className="text-center space-y-6 animate-fadeIn">
              <h1 className="text-5xl font-bold">About LUMIO</h1>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                The NFT marketplace for the Gravity Ecosystem — where creators, collectors, and innovators connect to
                redefine digital ownership.
              </p>
            </section>
          )}

          {activeSection === "mission" && (
            <section className="animate-fadeIn space-y-6">
              <div className="flex items-center gap-3 mb-4">
                <Target className="w-8 h-8 text-primary" />
                <h2 className="text-3xl font-bold">Our Mission</h2>
              </div>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Lumio is the first decentralized NFT marketplace on the Gravity Layer-1 blockchain — built to make
                creating, collecting, and trading NFTs smarter and fairer. It gives power back to artists and collectors
                with built-in royalties, rewards, and fair earnings — so creativity truly pays off.
              </p>
            </section>
          )}

          {activeSection === "values" && (
            <section className="animate-fadeIn space-y-10">
              <h2 className="text-3xl font-bold text-center">Built With Purpose</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[
                  {
                    icon: Shield,
                    title: "Security",
                    desc: "Audited by Galxe, with ongoing audits from Slowmist and 0xGuard.",
                  },
                  {
                    icon: Users,
                    title: "Creator Focused",
                    desc: "Empowering verified creators with tools for deployment and metadata control.",
                  },
                  {
                    icon: Zap,
                    title: "Fast & Efficient",
                    desc: "Powered by Gravity Chain’s blazing-fast transaction engine.",
                  },
                  {
                    icon: Heart,
                    title: "Community Driven",
                    desc: "Built by the community, shaped by real feedback and open governance.",
                  },
                  {
                    icon: Rocket,
                    title: "Innovation",
                    desc: "Introducing live minting, batch uploads, and cutting-edge marketplace features.",
                  },
                  {
                    icon: Shield,
                    title: "Transparency",
                    desc: "Open processes, fair fees, and no hidden costs. Always on-chain.",
                  },
                ].map((item, i) => (
                  <Card key={i} className="rounded-xl hover:shadow-md transition-shadow">
                    <CardContent className="p-6">
                      <div className="p-3 bg-primary/10 rounded-lg w-fit mb-4">
                        <item.icon className="w-6 h-6 text-primary" />
                      </div>
                      <h3 className="text-xl font-semibold mb-2">{item.title}</h3>
                      <p className="text-muted-foreground text-sm">{item.desc}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {activeSection === "features" && (
            <section className="animate-fadeIn space-y-10">
              <h2 className="text-3xl font-bold text-center">What We Offer</h2>
              <div className="grid gap-8">
                <div>
                  <h3 className="text-xl font-semibold mb-3">For Creators</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>Deploy your own NFT smart contracts</li>
                    <li>Upload metadata to IPFS</li>
                    <li>Set royalties and mint pricing</li>
                    <li>Manage whitelists and public minting</li>
                    <li>Track sales analytics</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-3">For Collectors</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>Discover verified creators</li>
                    <li>Trade NFTs with low fees</li>
                    <li>Join live minting events</li>
                    <li>Follow favorite creators</li>
                    <li>Build your digital portfolio</li>
                  </ul>
                </div>
              </div>
            </section>
          )}

          {activeSection === "community" && (
            <section className="text-center animate-fadeIn space-y-6">
              <h2 className="text-3xl font-bold">Join Our Community</h2>
              <p className="text-lg text-muted-foreground max-w-xl mx-auto">
                Whether you're a creator launching your first collection or a collector chasing the next big drop —
                Lumio is your gateway to the Gravity Chain NFT world.
              </p>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default About;
