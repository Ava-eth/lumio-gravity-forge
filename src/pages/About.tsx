import { useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Rocket, Users, Shield, Zap, Target, Heart, Code, Coins, Globe, ChevronDown } from "lucide-react";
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

        {/* Content Area */}
        <div className="flex-1 space-y-12 animate-fadeIn">
          {activeSection === "intro" && (
            <section className="text-center space-y-6">
              <h1 className="text-5xl font-bold">About LUMIO</h1>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                Lumio is the NFT marketplace for the Gravity Layer-1 blockchain — where creators, collectors, and
                innovators come together to redefine digital ownership and creativity.
              </p>
            </section>
          )}

          {activeSection === "mission" && (
            <section className="space-y-6">
              <div className="flex items-center gap-3 mb-4">
                <Target className="w-8 h-8 text-primary" />
                <h2 className="text-3xl font-bold">Our Mission</h2>
              </div>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Lumio is built to make NFT creation, trading, and collecting smarter and fairer. It restores creative
                power to artists and rewards collectors by embedding royalties and revenue-sharing directly into the
                protocol — ensuring fairness and transparency in every transaction.
              </p>
            </section>
          )}

          {activeSection === "values" && (
            <section className="space-y-10">
              <h2 className="text-3xl font-bold text-center">Built With Purpose</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[
                  {
                    icon: Shield,
                    title: "Security",
                    desc: "Audited by Galxe, with continuous security checks from Slowmist and 0xGuard.",
                  },
                  {
                    icon: Users,
                    title: "Creator Focused",
                    desc: "Empowering verified creators with full control of their smart contracts and metadata.",
                  },
                  {
                    icon: Zap,
                    title: "Fast & Efficient",
                    desc: "Powered by Gravity’s high-performance consensus engine for instant NFT actions.",
                  },
                  {
                    icon: Heart,
                    title: "Community Driven",
                    desc: "Built with community input, DAO feedback, and open governance proposals.",
                  },
                  {
                    icon: Rocket,
                    title: "Innovation",
                    desc: "Featuring batch minting, live events, and evolving creator rewards.",
                  },
                  {
                    icon: Globe,
                    title: "Transparency",
                    desc: "Fair fees, open metrics, and everything verifiable — on-chain.",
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
            <section className="space-y-10">
              <h2 className="text-3xl font-bold text-center">What We Offer</h2>
              <div className="grid gap-8">
                <div>
                  <h3 className="text-xl font-semibold mb-3">For Creators</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>Deploy your own NFT smart contracts</li>
                    <li>Upload media and metadata directly to IPFS</li>
                    <li>Set royalties and mint pricing easily</li>
                    <li>Manage public and private sales</li>
                    <li>Access real-time sales analytics</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-3">For Collectors</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>Discover verified creators and trending NFTs</li>
                    <li>Trade with ultra-low fees on Gravity</li>
                    <li>Join live mints and exclusive drops</li>
                    <li>Build and showcase your NFT portfolio</li>
                  </ul>
                </div>
              </div>
            </section>
          )}

          {activeSection === "community" && (
            <section className="text-center space-y-6">
              <h2 className="text-3xl font-bold">Join Our Community</h2>
              <p className="text-lg text-muted-foreground max-w-xl mx-auto">
                Whether you're a creator launching your first collection or a collector seeking the next rare find —
                Lumio is your home in the Gravity NFT world. Join us on Discord, follow the journey, and help shape the
                future of decentralized creativity.
              </p>
            </section>
          )}

          {activeSection === "developers" && (
            <section className="space-y-8">
              <div className="flex items-center gap-3">
                <Code className="w-8 h-8 text-primary" />
                <h2 className="text-3xl font-bold">Developers & API</h2>
              </div>
              <p className="text-muted-foreground text-lg">
                Lumio provides open APIs, SDKs, and smart contract templates for developers to build custom experiences
                on top of the marketplace — from minting bots to analytics dashboards.
              </p>

              <Card className="rounded-xl border-primary/20">
                <CardContent className="p-6 space-y-3">
                  <h3 className="font-semibold text-xl">Available Resources</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>REST & GraphQL API for NFT metadata and transactions</li>
                    <li>SDKs for React, Next.js, and Ethers.js</li>
                    <li>Developer dashboard for contract deployment</li>
                    <li>
                      Documentation at <span className="text-primary">docs.lumio.xyz</span>
                    </li>
                  </ul>
                </CardContent>
              </Card>
            </section>
          )}

          {activeSection === "rewards" && (
            <section className="space-y-8">
              <div className="flex items-center gap-3">
                <Coins className="w-8 h-8 text-primary" />
                <h2 className="text-3xl font-bold">Rewards & Commission</h2>
              </div>
              <p className="text-muted-foreground text-lg">
                Lumio rewards active creators, loyal collectors, and engaged community members through the{" "}
                <strong>$LUM</strong> rewards program.
              </p>

              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Earn rewards from every verified sale you make</li>
                <li>Collectors gain cashback in $LUM tokens</li>
                <li>Referral bonuses for creators onboarding others</li>
                <li>Community campaigns and governance rewards</li>
              </ul>
            </section>
          )}

          {activeSection === "faq" && (
            <section className="space-y-8">
              <h2 className="text-3xl font-bold text-center">Frequently Asked Questions</h2>
              <Accordion type="single" collapsible className="w-full max-w-2xl mx-auto">
                <AccordionItem value="item-1">
                  <AccordionTrigger>What makes Lumio different from other NFT marketplaces?</AccordionTrigger>
                  <AccordionContent>
                    Lumio is built natively on Gravity Layer-1 with creator royalties, instant settlements, and fair
                    governance at the protocol level — not just as features.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-2">
                  <AccordionTrigger>Can I deploy my own NFT collection?</AccordionTrigger>
                  <AccordionContent>
                    Absolutely! Lumio lets verified creators deploy and manage their smart contracts directly through
                    the dashboard, no coding needed.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-3">
                  <AccordionTrigger>How are royalties handled?</AccordionTrigger>
                  <AccordionContent>
                    Royalties are enforced on-chain. Each sale automatically distributes earnings to the creator’s
                    wallet per their royalty settings.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-4">
                  <AccordionTrigger>How do I earn rewards?</AccordionTrigger>
                  <AccordionContent>
                    By buying, selling, or referring new creators. Your actions generate $LUM points that can be
                    redeemed for bonuses or staking benefits.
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
