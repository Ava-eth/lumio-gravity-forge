import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "wagmi";
import { X, ChevronLeft, ChevronRight, Sparkles, Palette, TrendingUp, DollarSign, Award } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Card } from "@/components/ui/card";

const onboardingSteps = [
  {
    title: "Welcome to Lumio Markets",
    description: "Your gateway to the next generation of NFT trading on Gravity Alpha Mainnet",
    icon: Sparkles,
    image: "https://imgur.com/EKyQF7E.png",
    content: "Discover a seamless platform where creators and collectors unite to trade, stake, and showcase digital art. Join our thriving community and start your NFT journey today.",
    highlights: [
      "Create and deploy your own NFT collections",
      "Trade NFTs with zero gas fees",
      "Earn rewards through staking",
      "Join a vibrant creator community"
    ]
  },
  {
    title: "Mint from Live Collections",
    description: "Browse and mint NFTs from live public collections",
    icon: Palette,
    image: "https://imgur.com/EKyQF7E.png",
    steps: [
      { label: "Navigate to LIVE page", detail: "Click 'Live' in the header navigation" },
      { label: "Browse collections", detail: "Explore available NFTs from verified creators" },
      { label: "Select & mint", detail: "Choose your favorite NFT and mint directly" },
      { label: "View in wallet", detail: "See your new NFT in your profile" }
    ]
  },
  {
    title: "Deploy Your Collection",
    description: "Launch your own ERC-721 or ERC-1155 smart contract in minutes",
    icon: Award,
    image: "https://imgur.com/5A49DBg.png",
    steps: [
      { label: "Connect wallet", detail: "Use MetaMask or WalletConnect" },
      { label: "Access profile", detail: "Click your avatar in the header" },
      { label: "Complete verification", detail: "Verify through Galxe Passport" },
      { label: "Deploy collection", detail: "1500 G fee (1000G deploy + 500G mint)" }
    ],
    notice: "💡 Deployment fee: 1500 G tokens"
  },
  {
    title: "Trade & Auction",
    description: "List your NFTs for sale or create exciting auctions",
    icon: TrendingUp,
    image: "https://imgur.com/pwNm4fy.png",
    content: "From your profile Overview, list or auction your collectibles. Set your own prices or let the community decide through competitive bidding.",
    highlights: [
      "Fixed price listings with instant buy",
      "Timed auctions with automatic settlement",
      "Low platform fees",
      "Real-time bidding notifications"
    ]
  },
  {
    title: "Earn Commissions",
    description: "Get rewarded for your engagement and sales",
    icon: DollarSign,
    image: "https://imgur.com/xoa6HSG.png",
    content: "Active creators and traders earn commissions based on their platform activity. The more you engage, the more you earn!",
    highlights: [
      "Sales commission on your artwork",
      "Referral bonuses for new creators",
      "Staking rewards for NFT holders",
      "Special creator incentives"
    ]
  },
];

export function OnboardingDialog() {
  const [open, setOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [loading, setLoading] = useState(false);
  const { address } = useAccount();

  useEffect(() => {
    const checkOnboardingStatus = async () => {
      if (!address) return;

      try {
        // Check if user exists and get their onboarding status
        const { data: user, error } = await supabase
          .from("users")
          .select("dismissed_onboarding")
          .eq("wallet_address", address.toLowerCase())
          .maybeSingle();

        if (error && error.code !== 'PGRST116') {
          console.error("Error checking onboarding status:", error);
          return;
        }

        // Show dialog if user exists and hasn't dismissed onboarding, or if user doesn't exist yet
        if (!user || (user && !user.dismissed_onboarding)) {
          // Small delay for better UX
          setTimeout(() => setOpen(true), 500);
        }
      } catch (error) {
        console.error("Error checking onboarding status:", error);
      }
    };

    checkOnboardingStatus();
  }, [address]);

  const handleClose = async () => {
    if (dontShowAgain && address) {
      setLoading(true);
      try {
        // Check if user exists
        const { data: existingUser } = await supabase
          .from("users")
          .select("id")
          .ilike("wallet_address", address)
          .single();

        if (existingUser) {
          // Update existing user
          const { error } = await supabase
            .from("users")
            .update({ dismissed_onboarding: true })
            .ilike("wallet_address", address);

          if (error) throw error;
        } else {
          // Create new user with dismissed_onboarding = true
          const { error } = await supabase
            .from("users")
            .insert({ 
              wallet_address: address.toLowerCase(), 
              dismissed_onboarding: true 
            });

          if (error) throw error;
        }

        toast({
          title: "Preferences saved",
          description: "You won't see this onboarding again",
        });
      } catch (error) {
        console.error("Error updating onboarding preference:", error);
        toast({
          title: "Error",
          description: "Failed to save preferences",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    }
    setOpen(false);
    setCurrentStep(0);
  };

  const handleNext = () => {
    if (currentStep < onboardingSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleClose();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const currentStepData = onboardingSteps[currentStep];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-3xl p-0 gap-0 bg-gradient-to-br from-background via-background to-primary/5 border-2 border-primary/30 overflow-hidden">
        {/* Header */}
        <DialogHeader className="relative p-6 pb-4 border-b border-border/50 bg-gradient-to-r from-primary/5 to-secondary/5">
          <button
            onClick={() => setOpen(false)}
            className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none z-10"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </button>
          
          {/* Progress indicators */}
          <div className="flex gap-2 mb-6">
            {onboardingSteps.map((_, index) => (
              <div
                key={index}
                className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${
                  index === currentStep
                    ? "bg-gradient-to-r from-primary to-secondary scale-y-125"
                    : index < currentStep
                    ? "bg-primary/60"
                    : "bg-border"
                }`}
              />
            ))}
          </div>

          <div className="flex items-start gap-4">
            {currentStepData.icon && (
              <div className="flex-shrink-0 w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center ring-2 ring-primary/30">
                <currentStepData.icon className="w-8 h-8 text-primary" />
              </div>
            )}
            <div className="flex-1">
              <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                {currentStepData.title}
              </DialogTitle>
              <DialogDescription className="text-muted-foreground mt-2 text-base">
                {currentStepData.description}
              </DialogDescription>
              <div className="text-xs text-muted-foreground mt-2 font-medium">
                Step {currentStep + 1} of {onboardingSteps.length}
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Content */}
        <div className="p-8 min-h-[320px] max-h-[450px] overflow-y-auto">
          {/* Image preview */}
          {currentStepData.image && (
            <div className="mb-6 rounded-xl overflow-hidden border border-border/50 shadow-lg">
              <img
                src={currentStepData.image}
                alt={currentStepData.title}
                className="w-full h-48 object-cover"
              />
            </div>
          )}

          {/* Text content */}
          {currentStepData.content && (
            <p className="text-foreground leading-relaxed text-base mb-6">
              {currentStepData.content}
            </p>
          )}

          {/* Highlights */}
          {currentStepData.highlights && (
            <div className="grid gap-3 mb-6">
              {currentStepData.highlights.map((highlight, index) => (
                <Card key={index} className="p-4 bg-accent/30 border-primary/10 hover:border-primary/30 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <div className="w-2 h-2 rounded-full bg-primary" />
                    </div>
                    <span className="text-sm leading-relaxed text-foreground">{highlight}</span>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* Steps with details */}
          {currentStepData.steps && (
            <div className="space-y-4 mb-6">
              {currentStepData.steps.map((step, index) => (
                <Card key={index} className="p-4 bg-gradient-to-r from-accent/30 to-accent/10 border-primary/10 hover:border-primary/30 transition-all hover:shadow-md">
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-primary to-secondary text-primary-foreground flex items-center justify-center text-sm font-bold shadow-lg">
                      {index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-foreground mb-1">{step.label}</p>
                      <p className="text-sm text-muted-foreground leading-relaxed">{step.detail}</p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* Notice */}
          {currentStepData.notice && (
            <Card className="p-4 bg-primary/10 border-primary/30">
              <p className="text-sm text-foreground font-medium">{currentStepData.notice}</p>
            </Card>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 pt-4 border-t border-border/50 bg-accent/20 space-y-4">
          {/* Don't show again checkbox */}
          <div className="flex items-center space-x-3 p-3 rounded-lg bg-background/50 border border-border/50">
            <Checkbox
              id="dontShowAgain"
              checked={dontShowAgain}
              onCheckedChange={(checked) => setDontShowAgain(checked as boolean)}
              className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
            />
            <label
              htmlFor="dontShowAgain"
              className="text-sm text-foreground cursor-pointer font-medium select-none flex-1"
            >
              Don't show this onboarding again
            </label>
          </div>

          {/* Navigation buttons */}
          <div className="flex justify-between gap-4">
            <Button
              variant="outline"
              onClick={handlePrevious}
              disabled={currentStep === 0}
              className="gap-2 min-w-[120px]"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </Button>

            <Button
              onClick={handleNext}
              disabled={loading}
              className="gap-2 min-w-[120px] bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90"
            >
              {currentStep === onboardingSteps.length - 1 ? (
                loading ? (
                  <>
                    <Sparkles className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Get Started
                  </>
                )
              ) : (
                <>
                  Next
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
