import { useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Rocket, Users, Shield, Zap, Target, Heart, Menu, X, Code, Coins, FileCode, Layers } from "lucide-react";

const sections = [
  { id: "intro", label: "About Lumio" },
  { id: "vision", label: "Vision" },
  { id: "marketplace", label: "Marketplace" },
  { id: "rewards", label: "Rewards & Commission" },
  { id: "nfts", label: "NFTs" },
  { id: "roadmap", label: "Roadmap" },
  { id: "contracts", label: "Contracts" },
  { id: "faq", label: "FAQ" },
];

const About = () => {
  const [activeSection, setActiveSection] = useState("intro");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Banner */}
      <div className="relative w-full h-72 overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1644982645837-516e6d6bfa6c?auto=format&fit=crop&w=1920&q=80"
          alt="Lumio Banner"
          className="object-cover w-full h-full"
        />
        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
          <h1 className="text-5xl font-bold text-white drop-shadow-lg">About Lumio</h1>
        </div>
      </div>

      <main className="flex flex-1 container mx-auto px-6 py-12 gap-10 relative">
        {/* Sidebar toggle for mobile */}
        <button
          className="md:hidden fixed top-24 left-4 z-50 bg-primary text-white p-2 rounded-md shadow-md"
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        {/* Sidebar */}
        <aside
          className={`fixed md:static top-0 left-0 h-full md:h-auto w-64 bg-background border-r border-border transform ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          } md:translate-x-0 transition-transform duration-300 ease-in-out z-40 p-6 md:p-0 md:pr-4 md:border-none md:w-64 md:sticky md:top-32`}
        >
          <nav className="space-y-2">
            {sections.map((section) => (
              <button
                key={section.id}
                onClick={() => {
                  setActiveSection(section.id);
                  setSidebarOpen(false);
                }}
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

        {/* Main content */}
        <div className="flex-1 space-y-16">
          {activeSection === "intro" && (
            <section className="animate-fadeIn space-y-6">
              <h2 className="text-3xl font-bold">About Lumio</h2>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Lumio emerges as the first decentralized marketplace on the Gravity Layer-1 blockchain — built to push
                the boundaries of NFT innovation. In an age where digital ownership often loses its meaning, Lumio
                brings it back to life. It restores control to creators, collectors, and innovators by embedding
                royalties, rewards, and fair distribution directly into the protocol itself.
              </p>
            </section>
          )}

          {activeSection === "vision" && (
            <section className="animate-fadeIn space-y-6">
              <h2 className="text-3xl font-bold">Vision</h2>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Our vision is simple — to create a fair, transparent, and creator-first digital economy. Lumio is not
                just a marketplace; it's a movement toward decentralized ownership where creators define their future
                and collectors gain meaningful, verifiable value.
              </p>
            </section>
          )}

          {activeSection === "marketplace" && (
            <section className="animate-fadeIn space-y-10">
              <h2 className="text-3xl font-bold">Marketplace</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[
                  {
                    icon: Rocket,
                    title: "Decentralized Trading",
                    desc: "Completely on-chain NFT marketplace powered by Gravity Layer-1.",
                  },
                  {
                    icon: Users,
                    title: "Creator Verification",
                    desc: "Verified creators ensure authenticity and trust across collections.",
                  },
                  {
                    icon: Shield,
                    title: "Smart Security",
                    desc: "Audited contracts and secure interactions built at the protocol level.",
                  },
                  {
                    icon: Zap,
                    title: "Fast Transactions",
                    desc: "Experience ultra-low fees and near-instant NFT transactions.",
                  },
                  {
                    icon: Heart,
                    title: "Community Power",
                    desc: "Governed by users, shaped by votes, built by the community.",
                  },
                  {
                    icon: Target,
                    title: "Transparent Royalties",
                    desc: "Royalties are automated and fairly distributed — no middlemen.",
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

          {activeSection === "rewards" && (
            <section className="animate-fadeIn space-y-6">
              <h2 className="text-3xl font-bold">Rewards & Commission</h2>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Lumio integrates an equitable reward system where creators, collectors, and traders all earn. From mint
                rewards and referral bonuses to trade commissions and liquidity incentives — every interaction fuels the
                ecosystem. The more you participate, the more you earn.
              </p>
            </section>
          )}

          {activeSection === "nfts" && (
            <section className="animate-fadeIn space-y-6">
              <h2 className="text-3xl font-bold">NFTs</h2>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Lumio supports diverse NFT standards for every kind of creator — from visual artists to game developers
                and musicians. You can deploy, mint, and manage NFTs directly through Lumio’s user-friendly interface,
                all without writing a single line of code.
              </p>
            </section>
          )}

          {activeSection === "roadmap" && (
            <section className="animate-fadeIn space-y-6">
              <h2 className="text-3xl font-bold">Roadmap</h2>
              <ul className="list-disc list-inside text-muted-foreground space-y-2">
                <li>✅ Launch of Lumio Marketplace (Phase 1)</li>
                <li>🚀 Creator Launchpad & Verified Deployments</li>
                <li>💎 NFT Analytics Dashboard</li>
                <li>🌐 Cross-Chain NFT Swaps (Gravity Bridge)</li>
                <li>🏦 Lumio DAO and Governance</li>
              </ul>
            </section>
          )}

          {activeSection === "contracts" && (
            <section className="animate-fadeIn space-y-6">
              <h2 className="text-3xl font-bold flex items-center gap-2">
                <FileCode className="w-6 h-6 text-primary" /> Contracts
              </h2>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Lumio smart contracts are fully open-source, verified, and audited. Built for composability and easy
                integration for developers across the Gravity ecosystem.
              </p>
              <div className="bg-muted/30 p-4 rounded-lg font-mono text-sm overflow-x-auto">
                {`// Example Contract
address: 0x7A6d4B0FDc6613F419233Fd8a2181Fd56700bc3E
Network: Gravity Mainnet
Type: Marketplace Core`}
              </div>
            </section>
          )}

          {activeSection === "faq" && (
            <section className="animate-fadeIn space-y-6">
              <h2 className="text-3xl font-bold">FAQ</h2>
              <details className="p-4 border rounded-lg">
                <summary className="font-semibold cursor-pointer">How do I start on Lumio?</summary>
                <p className="mt-2 text-muted-foreground">
                  Connect your wallet, verify your creator status, and begin minting or collecting NFTs instantly.
                </p>
              </details>
              <details className="p-4 border rounded-lg">
                <summary className="font-semibold cursor-pointer">What network does Lumio use?</summary>
                <p className="mt-2 text-muted-foreground">Lumio runs on Gravity Layer-1 blockchain.</p>
              </details>
              <details className="p-4 border rounded-lg">
                <summary className="font-semibold cursor-pointer">Are royalties automatic?</summary>
                <p className="mt-2 text-muted-foreground">
                  Yes! Royalties are built into the smart contracts and paid automatically on every sale.
                </p>
              </details>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default About;
