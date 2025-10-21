import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Rocket, Users, Shield, Zap, Target, Heart } from "lucide-react";

const About = () => {
  const sidebarLinks = [
    { id: "intro", label: "About LUMIO" },
    { id: "mission", label: "Our Mission" },
    { id: "values", label: "Built With Purpose" },
    { id: "features", label: "What We Offer" },
    { id: "community", label: "Join Our Community" },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <main className="flex flex-1 container mx-auto px-4 py-12 gap-10">
        {/* Sidebar */}
        <aside className="hidden md:block w-64 border-r border-border pr-6 sticky top-24 self-start h-fit">
          <nav className="space-y-4">
            {sidebarLinks.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                className="block text-muted-foreground hover:text-primary transition-colors font-medium"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </aside>

        {/* Main Content */}
        <div className="flex-1 space-y-24 overflow-hidden">
          {/* Hero Section */}
          <section id="intro" className="text-center mb-16">
            <h1 className="text-4xl md:text-6xl font-bold mb-6">About LUMIO</h1>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
              The NFT marketplace for the Gravity Ecosystem
            </p>
          </section>

          {/* Mission Section */}
          <section id="mission" className="max-w-4xl mx-auto">
            <Card>
              <CardContent className="p-8">
                <div className="flex items-center gap-3 mb-4">
                  <Target className="w-8 h-8 text-primary" />
                  <h2 className="text-3xl font-bold">Our Mission</h2>
                </div>
                <p className="text-lg text-muted-foreground leading-relaxed">
                  Lumio is the first decentralized NFT marketplace on the Gravity Layer-1 blockchain — built to make
                  creating, collecting, and trading NFTs smarter and fairer. It gives power back to artists and
                  collectors with built-in royalties, rewards, and fair earnings — so creativity truly pays off.
                </p>
              </CardContent>
            </Card>
          </section>

          {/* Values Section */}
          <section id="values" className="mb-16">
            <h2 className="text-3xl font-bold text-center mb-8">Built With Purpose</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
              {[
                {
                  icon: Shield,
                  title: "Security",
                  desc: "Audited by Galxe, with plans for Slowmist and 0xGuard audits.",
                },
                {
                  icon: Users,
                  title: "Creator Focused",
                  desc: "Empowering verified creators with advanced contract and metadata tools.",
                },
                {
                  icon: Zap,
                  title: "Fast & Efficient",
                  desc: "Powered by Gravity Chain’s high-performance infrastructure.",
                },
                {
                  icon: Heart,
                  title: "Community Driven",
                  desc: "Built by the community, for the community — your feedback shapes us.",
                },
                {
                  icon: Rocket,
                  title: "Innovation",
                  desc: "Pioneering live minting, batch uploads, and evolving creator features.",
                },
                {
                  icon: Shield,
                  title: "Transparency",
                  desc: "Fair fees, open communication, and zero hidden costs.",
                },
              ].map((item, i) => (
                <Card key={i}>
                  <CardContent className="p-6">
                    <div className="p-3 bg-primary/10 rounded-lg w-fit mb-4">
                      <item.icon className="w-6 h-6 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">{item.title}</h3>
                    <p className="text-muted-foreground">{item.desc}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          {/* Platform Features */}
          <section id="features" className="max-w-4xl mx-auto mb-16">
            <h2 className="text-3xl font-bold text-center mb-8">What We Offer</h2>
            <Card>
              <CardContent className="p-8 space-y-6">
                <div>
                  <h3 className="text-xl font-semibold mb-2">For Creators</h3>
                  <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                    <li>Deploy your own NFT smart contracts</li>
                    <li>Upload complete metadata collections to IPFS</li>
                    <li>Set custom mint prices and royalties</li>
                    <li>Manage whitelist and public minting</li>
                    <li>Track sales and analytics</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-2">For Collectors</h3>
                  <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                    <li>Discover and mint NFTs from verified creators</li>
                    <li>Trade on the marketplace with low fees</li>
                    <li>Join live minting events</li>
                    <li>Follow your favorite creators</li>
                    <li>Build your digital collection</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-2">Platform Benefits</h3>
                  <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                    <li>Low transaction fees on Gravity Chain</li>
                    <li>Decentralized IPFS storage via Pinata</li>
                    <li>Secure wallet integration (MetaMask, WalletConnect)</li>
                    <li>Real-time activity feeds and notifications</li>
                    <li>Mobile-responsive design</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </section>

          {/* Call to Action */}
          <section id="community" className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl font-bold mb-4">Join Our Community</h2>
            <p className="text-lg text-muted-foreground mb-8">
              Whether you're a creator launching your collection or a collector seeking unique digital art, Lumio is
              your gateway to the Gravity Chain NFT ecosystem.
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default About;
