import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAccount } from "wagmi";
import { WalletSwitcher } from "@/components/ui/wallet-switcher";
import { cn } from "@/lib/utils";
import { 
  Rocket, 
  Coins, 
  ArrowLeftRight, 
  Droplets, 
  TrendingUp,
  Shield,
  Users,
  Clock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Flame
} from "lucide-react";
import LaunchpadTokenDeploy from "@/components/launchpad/LaunchpadTokenDeploy";
import LaunchpadFullLaunch from "@/components/launchpad/LaunchpadFullLaunch";
import LaunchpadSwap from "@/components/launchpad/LaunchpadSwap";
import LaunchpadProjects from "@/components/launchpad/LaunchpadProjects";
import LaunchpadStats from "@/components/launchpad/LaunchpadStats";
import LaunchpadSpotlight from "@/components/launchpad/LaunchpadSpotlight";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

const Launchpad = () => {
  const { isConnected } = useAccount();
  const [activeTab, setActiveTab] = useState("projects");
  const [currentSlide, setCurrentSlide] = useState(0);

  // Carousel slides for hero section
  const carouselSlides = [
    {
      title: "Launch Your Token",
      description: "Deploy ERC20 tokens with customizable burn, tax, and reflection features on Gravity Chain",
      icon: Rocket,
      gradient: "from-blue-500 to-purple-500"
    },
    {
      title: "Multi-Mode Presales",
      description: "Choose from Presale, Degen, ICO, IDO, TGE, or Fair Launch modes with full customization",
      icon: Flame,
      gradient: "from-purple-500 to-pink-500"
    },
    {
      title: "Secure Escrow",
      description: "All funds held in audited smart contract escrow - no admin access to your investments",
      icon: Shield,
      gradient: "from-pink-500 to-red-500"
    },
    {
      title: "Built-in Trading",
      description: "Native DEX with slippage protection, auto-liquidity, and time-locked LP tokens",
      icon: ArrowLeftRight,
      gradient: "from-green-500 to-teal-500"
    }
  ];

  // Auto-advance carousel
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % carouselSlides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const nextSlide = () => {
    setCurrentSlide(prev => (prev + 1) % carouselSlides.length);
  };

  const prevSlide = () => {
    setCurrentSlide(prev => (prev - 1 + carouselSlides.length) % carouselSlides.length);
  };

  const features = [
    {
      icon: Coins,
      title: "Token Factory",
      description: "Deploy ERC20 tokens with burn, tax, and reflection features",
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      icon: Rocket,
      title: "Multi-Mode Launch",
      description: "Presale, Degen, ICO, IDO, TGE, or Fair Launch",
      color: "text-purple-500",
      bgColor: "bg-purple-500/10",
    },
    {
      icon: Shield,
      title: "Escrow Protection",
      description: "All funds secured in smart contract escrow",
      color: "text-green-500",
      bgColor: "bg-green-500/10",
    },
    {
      icon: ArrowLeftRight,
      title: "Built-in Swap",
      description: "Native DEX with slippage protection",
      color: "text-orange-500",
      bgColor: "bg-orange-500/10",
    },
    {
      icon: Lock,
      title: "Liquidity Lock",
      description: "Time-locked or burned liquidity options",
      color: "text-cyan-500",
      bgColor: "bg-cyan-500/10",
    },
    {
      icon: TrendingUp,
      title: "Reputation System",
      description: "On-chain trust scores for creators",
      color: "text-pink-500",
      bgColor: "bg-pink-500/10",
    },
  ];

  return (
    <>
      <Navbar />
      <div className="min-h-screen bg-gradient-to-b from-background to-accent/5 flex flex-col">
        {/* Hero Carousel */}
        <div className="relative overflow-hidden">
          <div className="relative h-[320px] md:h-[380px]">
            {carouselSlides.map((slide, index) => {
              const Icon = slide.icon;
              return (
                <div 
                  key={index} 
                  className={cn(
                    "absolute inset-0 transition-all duration-700",
                    index === currentSlide 
                      ? "opacity-100 translate-x-0" 
                      : index < currentSlide 
                        ? "opacity-0 -translate-x-full"
                        : "opacity-0 translate-x-full"
                  )}
                >
                  <div className={cn(
                    "h-full bg-gradient-to-br p-8 md:p-12 flex flex-col items-center justify-center text-white text-center",
                    slide.gradient
                  )}>
                    <Icon className="w-16 h-16 md:w-20 md:h-20 mb-6 animate-pulse drop-shadow-lg" />
                    <h2 className="text-3xl md:text-5xl font-bold mb-4 drop-shadow-lg">{slide.title}</h2>
                    <p className="text-lg md:text-xl max-w-3xl opacity-90 mb-6">{slide.description}</p>
                    
                    {/* CTA Buttons */}
                    <div className="flex flex-wrap justify-center gap-4">
                      {!isConnected ? (
                        <div className="bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-lg border border-white/30 p-1">
                          <WalletSwitcher variant="default" size="lg" />
                        </div>
                      ) : (
                        <>
                          <Button 
                            size="lg" 
                            onClick={() => setActiveTab("deploy")}
                            className="bg-white/20 hover:bg-white/30 backdrop-blur-sm border-white/30 text-white"
                          >
                            <Coins className="mr-2 h-5 w-5" />
                            Deploy Token
                          </Button>
                          <Button 
                            size="lg" 
                            onClick={() => setActiveTab("launch")}
                            className="bg-white text-gray-900 hover:bg-white/90"
                          >
                            <Rocket className="mr-2 h-5 w-5" />
                            Full Launch
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Navigation Buttons */}
          <button 
            onClick={prevSlide} 
            className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full transition-all hover:scale-110"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button 
            onClick={nextSlide} 
            className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full transition-all hover:scale-110"
          >
            <ChevronRight className="w-6 h-6" />
          </button>

          {/* Dots Indicator */}
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2">
            {carouselSlides.map((_, index) => (
              <button 
                key={index} 
                onClick={() => setCurrentSlide(index)} 
                className={cn(
                  "h-3 rounded-full transition-all duration-300",
                  index === currentSlide 
                    ? "bg-white w-8" 
                    : "bg-white/50 w-3 hover:bg-white/70"
                )} 
              />
            ))}
          </div>
        </div>

        <div className="container mx-auto px-4 py-8">
          {/* Stats Bar */}
          <div className="mb-8">
            <LaunchpadStats />
          </div>

          {/* Spotlight Section */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
              <Rocket className="h-6 w-6 text-primary" />
              Live Spotlight
            </h2>
            <LaunchpadSpotlight 
              onViewProject={(id) => console.log("View project:", id)}
              onContribute={() => setActiveTab("projects")}
            />
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <Card 
                  key={index} 
                  className="text-center hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 group cursor-pointer"
                >
                  <CardContent className="pt-6">
                    <div className={cn(
                      "h-12 w-12 rounded-xl flex items-center justify-center mx-auto mb-3 transition-transform duration-300 group-hover:scale-110",
                      feature.bgColor
                    )}>
                      <Icon className={cn("h-6 w-6", feature.color)} />
                    </div>
                    <h3 className="font-semibold text-sm mb-1 group-hover:text-primary transition-colors">{feature.title}</h3>
                    <p className="text-xs text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Main Content Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="grid w-full grid-cols-5 lg:w-auto lg:inline-grid bg-muted/50 p-1">
              <TabsTrigger 
                value="projects" 
                className="flex items-center gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all"
              >
                <Users className="h-4 w-4" />
                <span className="hidden sm:inline">Projects</span>
              </TabsTrigger>
              <TabsTrigger 
                value="deploy" 
                className="flex items-center gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all"
              >
                <Coins className="h-4 w-4" />
                <span className="hidden sm:inline">Deploy</span>
              </TabsTrigger>
              <TabsTrigger 
                value="launch" 
                className="flex items-center gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all"
              >
                <Rocket className="h-4 w-4" />
                <span className="hidden sm:inline">Launch</span>
              </TabsTrigger>
              <TabsTrigger 
                value="swap" 
                className="flex items-center gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all"
              >
                <ArrowLeftRight className="h-4 w-4" />
                <span className="hidden sm:inline">Swap</span>
              </TabsTrigger>
              <TabsTrigger 
                value="liquidity" 
                className="flex items-center gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all"
              >
                <Droplets className="h-4 w-4" />
                <span className="hidden sm:inline">Liquidity</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="projects" className="animate-in fade-in-50 duration-300">
              <LaunchpadProjects />
            </TabsContent>

            <TabsContent value="deploy" className="animate-in fade-in-50 duration-300">
              {isConnected ? (
                <LaunchpadTokenDeploy />
              ) : (
                <Card className="border-dashed border-2 hover:border-primary/50 transition-colors">
                  <CardContent className="py-16 text-center">
                    <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <Coins className="h-8 w-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Connect Wallet</h3>
                    <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                      Connect your wallet to deploy custom ERC20 tokens with advanced features
                    </p>
                    <WalletSwitcher variant="default" size="lg" />
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="launch" className="animate-in fade-in-50 duration-300">
              {isConnected ? (
                <LaunchpadFullLaunch />
              ) : (
                <Card className="border-dashed border-2 hover:border-primary/50 transition-colors">
                  <CardContent className="py-16 text-center">
                    <div className="h-16 w-16 rounded-full bg-purple-500/10 flex items-center justify-center mx-auto mb-4">
                      <Rocket className="h-8 w-8 text-purple-500" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Connect Wallet</h3>
                    <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                      Connect your wallet to launch a full token presale with escrow protection
                    </p>
                    <WalletSwitcher variant="default" size="lg" />
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="swap" className="animate-in fade-in-50 duration-300">
              {isConnected ? (
                <LaunchpadSwap />
              ) : (
                <Card className="border-dashed border-2 hover:border-primary/50 transition-colors">
                  <CardContent className="py-16 text-center">
                    <div className="h-16 w-16 rounded-full bg-orange-500/10 flex items-center justify-center mx-auto mb-4">
                      <ArrowLeftRight className="h-8 w-8 text-orange-500" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Connect Wallet</h3>
                    <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                      Connect your wallet to swap tokens with slippage protection
                    </p>
                    <WalletSwitcher variant="default" size="lg" />
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="liquidity" className="animate-in fade-in-50 duration-300">
              <Card className="border-primary/20 bg-gradient-to-br from-cyan-500/5 to-blue-500/5">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Lock className="h-5 w-5 text-cyan-500" />
                    Liquidity Management
                  </CardTitle>
                  <CardDescription>
                    Add, lock, or burn liquidity for your projects
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-12 text-muted-foreground">
                    <div className="h-16 w-16 rounded-full bg-cyan-500/10 flex items-center justify-center mx-auto mb-4">
                      <Clock className="h-8 w-8 text-cyan-500 animate-pulse" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">Coming Soon</h3>
                    <p className="text-muted-foreground max-w-sm mx-auto">
                      Time-locked and burned liquidity options will be available in the next update
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        {/* How It Works */}
        <div className="bg-gradient-to-b from-muted/30 to-muted/60 py-16 mt-8">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold text-center mb-4">How It Works</h2>
            <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
              Launch your token in four simple steps with full security and transparency
            </p>
            <div className="grid md:grid-cols-4 gap-8">
              {[
                {
                  step: "1",
                  title: "Deploy Token",
                  description: "Create your ERC20 token with customizable features",
                  icon: Coins,
                  color: "from-blue-500 to-purple-500"
                },
                {
                  step: "2",
                  title: "Configure Launch",
                  description: "Set up presale, degen mode, or direct listing",
                  icon: Rocket,
                  color: "from-purple-500 to-pink-500"
                },
                {
                  step: "3",
                  title: "Secure Escrow",
                  description: "All funds held in smart contract escrow",
                  icon: Shield,
                  color: "from-pink-500 to-red-500"
                },
                {
                  step: "4",
                  title: "Go Live",
                  description: "Launch with auto-liquidity and trading",
                  icon: TrendingUp,
                  color: "from-green-500 to-teal-500"
                },
              ].map((item, index) => {
                const Icon = item.icon;
                return (
                  <div key={index} className="text-center group">
                    <div className={cn(
                      "h-16 w-16 rounded-2xl bg-gradient-to-br text-white flex items-center justify-center mx-auto mb-4 shadow-lg transition-transform duration-300 group-hover:scale-110 group-hover:shadow-xl",
                      item.color
                    )}>
                      <Icon className="h-8 w-8" />
                    </div>
                    <div className="text-xs font-bold text-primary mb-2">STEP {item.step}</div>
                    <h3 className="font-semibold text-lg mb-2">{item.title}</h3>
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Trust Indicators */}
        <div className="container mx-auto px-4 py-16">
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: CheckCircle2,
                title: "10% Platform Fee",
                description: "Transparent fees paid in G token by users",
                color: "text-green-500",
                bgColor: "bg-green-500/10"
              },
              {
                icon: Shield,
                title: "Escrow Protected",
                description: "No admin access to user funds",
                color: "text-blue-500",
                bgColor: "bg-blue-500/10"
              },
              {
                icon: TrendingUp,
                title: "Reputation System",
                description: "On-chain trust scores for all creators",
                color: "text-purple-500",
                bgColor: "bg-purple-500/10"
              }
            ].map((item, index) => {
              const Icon = item.icon;
              return (
                <Card key={index} className="text-center hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 group">
                  <CardContent className="pt-8 pb-6">
                    <div className={cn(
                      "h-14 w-14 rounded-xl flex items-center justify-center mx-auto mb-4 transition-transform duration-300 group-hover:scale-110",
                      item.bgColor
                    )}>
                      <Icon className={cn("h-7 w-7", item.color)} />
                    </div>
                    <h3 className="font-semibold text-lg mb-2">{item.title}</h3>
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default Launchpad;
