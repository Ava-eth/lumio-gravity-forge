import { useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Rocket, Users, Shield, Zap, Target, Heart, Code, Coins, Globe } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const sections = [
  { id: "intro", label: "About LUMIO" },
  { id: "mission", label: "Our Mission" },
  { id: "values", label: "Built With Purpose" },
  { id: "features", label: "What We Offer" },
  { id: "community", label: "Join Our Community" },
  { id: "developers", label: "Developers & API" },
  { id: "rewards", label: "Rewards & Commission" },
  { id: "faq", label: "FAQ" },
];

const About = () => {
  const [activeSection, setActiveSection] = useState("intro");

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Banner */}
      <div className="relative w-full h-72 md:h-96 overflow-hidden">
        <img src="https://imgur.com/DBGHm1e.png" alt="Lumio banner" className="w-full h-full object-cover" />
          </div>

      <main className="flex flex-1 container mx-auto px-4 sm:px-6 py-12 gap-10 flex-col md:flex-row">
        {/* Sidebar for desktop */}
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

        {/* Mobile horizontal menu */}
        <div className="md:hidden overflow-x-auto no-scrollbar mb-6">
          <div className="flex space-x-3 pb-2 border-b border-border">
            {sections.map((section) => (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id)}
                className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  activeSection === section.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted hover:bg-primary/10 text-muted-foreground"
                }`}
              >
                {section.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 space-y-12 animate-fadeIn">
          {/* INTRO */}
          {activeSection === "intro" && (
            <section className="text-left space-y-6">
              <h2 className="text-4xl font-bold">Introduction</h2>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                Lumio emerges as the inaugural decentralized marketplace on the Gravity Layer-1 blockchain, purpose-built to advance the frontiers of non-fungible token (NFT) innovation. Creative ownership has too often been diluted or undervalued, Lumio restores agency to artists, collectors, and innovators by embedding royalties, rewards, and equitable distribution mechanisms at the protocol level.
              </p>
            </section>
          )}

          {/* MISSION */}
          {activeSection === "mission" && (
            <section className="space-y-6">
              <div className="flex items-left gap-3 mb-4">
                <Target className="w-8 h-8 text-primary" />
                <h2 className="text-3xl font-bold">Vision</h2>
              </div>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Lumio empowers creators and collectors by embedding royalties and fair rewards directly into the
                blockchain. It’s not just an NFT marketplace — it’s a creative economy where everyone wins.
              </p>
              <div className="grid gap-8">
                <div>
                  <h3 className="text-xl font-semibold mb-3">For Creators</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>Deploy your NFT contracts easily</li>
                    <li>Upload assets to IPFS</li>
                    <li>Set royalties and mint prices</li>
                    <li>Host whitelist and public mints</li>
                    <li>Track sales performance</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-3">For Collectors</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>Discover verified creators and top drops</li>
                    <li>Trade NFTs with ultra-low fees</li>
                    <li>Join live mints and limited collections</li>
                    <li>Showcase your collection publicly</li>
                  </ul>
                </div>

                              <p className="text-lg text-muted-foreground leading-relaxed">
                Lumio empowers creators and collectors by embedding royalties and fair rewards directly into the
                blockchain. It’s not just an NFT marketplace — it’s a creative economy where everyone wins.
              </p>
              <div className="grid gap-8">
                <div>
                  <h3 className="text-xl font-semibold mb-3">For Creators</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>Deploy your NFT contracts easily</li>
                    <li>Upload assets to IPFS</li>
                    <li>Set royalties and mint prices</li>
                    <li>Host whitelist and public mints</li>
                    <li>Track sales performance</li>
                  </ul>
                </div>

              </div>
            </section>
          )}

          {/* VALUES */}
          {activeSection === "values" && (
            <section className="space-y-10">
              <h2 className="text-3xl font-bold text-left">Built With Purpose</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[
                  {
                    icon: Shield,
                    title: "Security",
                    desc: "Audited by Galxe, with continuous reviews from Slowmist and 0xGuard.",
                  },
                  {
                    icon: Users,
                    title: "Creator Focused",
                    desc: "Empowering verified creators with full control over their smart contracts and metadata.",
                  },
                  {
                    icon: Zap,
                    title: "Fast & Efficient",
                    desc: "Powered by Gravity’s ultra-fast transaction engine for near-instant mints.",
                  },
                  {
                    icon: Heart,
                    title: "Community Driven",
                    desc: "Shaped by community input, open governance, and DAO collaboration.",
                  },
                  {
                    icon: Rocket,
                    title: "Innovation",
                    desc: "Features like batch minting, live events, and adaptive royalties.",
                  },
                  {
                    icon: Globe,
                    title: "Transparency",
                    desc: "Open data, fair fees, and 100% on-chain validation.",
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

          {/* FEATURES */}
          {activeSection === "features" && (
            <section className="space-y-10">
              <h2 className="text-3xl font-bold text-left">What We Offer</h2>
              <div className="grid gap-8">
                <div>
                  <h3 className="text-xl font-semibold mb-3">For Creators</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>Deploy your NFT contracts easily</li>
                    <li>Upload assets to IPFS</li>
                    <li>Set royalties and mint prices</li>
                    <li>Host whitelist and public mints</li>
                    <li>Track sales performance</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-3">For Collectors</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>Discover verified creators and top drops</li>
                    <li>Trade NFTs with ultra-low fees</li>
                    <li>Join live mints and limited collections</li>
                    <li>Showcase your collection publicly</li>
                  </ul>
                </div>
              </div>
            </section>
          )}

          {/* COMMUNITY */}
          {activeSection === "community" && (
            <section className="text-left space-y-6">
              <h2 className="text-3xl font-bold">Join Our Community</h2>
              <p className="text-lg text-muted-foreground max-w-xl mx-auto">
                Whether you’re minting your first NFT or hunting the next big drop, Lumio is your creative hub on
                Gravity Chain. Join our Discord, follow updates, and shape the NFT future.
              </p>
            </section>
          )}

          {/* DEVELOPERS */}
          {activeSection === "developers" && (
            <section className="space-y-8">
              <div className="flex items-left gap-3">
                <Code className="w-8 h-8 text-primary" />
                <h2 className="text-3xl font-bold">Developers & API</h2>
              </div>
              <p className="text-muted-foreground text-lg">
                Build on top of Lumio with open APIs, SDKs, and ready-to-use smart contract templates. From automation
                to analytics — extend Lumio your way.
              </p>

              <Card className="rounded-xl border-primary/20">
                <CardContent className="p-6 space-y-3">
                  <h3 className="font-semibold text-xl">Resources</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>REST & GraphQL APIs for NFT data</li>
                    <li>SDKs for React, Next.js, and Ethers.js</li>
                    <li>Testnet endpoints for Gravity developers</li>
                    <li>
                      Docs available at <span className="text-primary">docs.lumio.xyz</span>
                    </li>
                  </ul>
                </CardContent>
              </Card>
            </section>
          )}

          {/* REWARDS */}
          {activeSection === "rewards" && (
            <section className="space-y-8">
              <div className="flex items-Left gap-3">
                <Coins className="w-8 h-8 text-primary" />
                <h2 className="text-3xl font-bold">Rewards & Commission</h2>
              </div>
              <p className="text-muted-foreground text-lg">
                Earn rewards by creating, trading, and engaging with the Lumio ecosystem. Every transaction contributes
                to your <strong>$LUM</strong> earnings.
              </p>

              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Royalties on every verified sale</li>
                <li>Cashback for active collectors</li>
                <li>Referral bonuses for onboarding creators</li>
                <li>Seasonal staking and governance rewards</li>
              </ul>
            </section>
          )}

          {/* FAQ */}
          {activeSection === "faq" && (
            <section className="space-y-8">
              <h2 className="text-3xl font-bold text-left">Frequently Asked Questions</h2>
              <Accordion type="single" collapsible className="w-full max-w-2xl mx-auto">
                <AccordionItem value="item-1">
                  <AccordionTrigger>What makes Lumio different?</AccordionTrigger>
                  <AccordionContent>
                    Lumio is powered by Gravity Layer-1 with on-chain royalties, instant settlements, and transparent
                    governance — built for fairness from the ground up.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-2">
                  <AccordionTrigger>Can I deploy my own NFT collection?</AccordionTrigger>
                  <AccordionContent>
                    Yes. Lumio provides a seamless creator dashboard for launching verified NFT contracts with no coding
                    required.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-3">
                  <AccordionTrigger>How do royalties work?</AccordionTrigger>
                  <AccordionContent>
                    Royalties are written directly into smart contracts, ensuring that creators earn automatically on
                    every resale.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-4">
                  <AccordionTrigger>How do I earn $LUM rewards?</AccordionTrigger>
                  <AccordionContent>
                    By trading, minting, or referring others. Your actions generate points redeemable for $LUM tokens
                    and community perks.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default About;
