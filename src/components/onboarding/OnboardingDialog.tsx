import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "wagmi";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const onboardingSteps = [
  {
    title: "Welcome to Lumio Markets",
    description: "Your gateway to the next generation of NFT trading and creation on Gravity Alpha Mainnet",
    image: "https://imgur.com/EKyQF7E.png",
    content: "Discover a seamless platform where creators and collectors unite to trade, stake, and showcase digital art.",
  },
  {
    title: "How to Mint NFTs",
    description: "Navigate to the LIVE page from the header to mint from collections that are live and public.",
    image: "https://imgur.com/EKyQF7E.png",
    content: "Browse live collections, select your favorite NFTs, and mint them directly on the blockchain.",
  },
  {
    title: "Deploy Your Collection",
    description: "Launch your own ERC-721 or ERC-1155 smart contract in minutes",
    image: "https://imgur.com/5A49DBg.png",
    steps: [
      "Connect your wallet",
      "Go to your Profile from the Circular Avatar",
      "Complete the Galxe Passport Verification",
      "Deploy your collection (1500 G token fee)",
      "1000G Deployment + 500G Mint Fee",
    ],
  },
  {
    title: "Trade & Auction",
    description: "List your NFTs for sale or create exciting auctions",
    image: "https://imgur.com/pwNm4fy.png",
    content: "From your profile Overview, list or auction your collectibles for the community to acquire. Let the highest bidder win!",
  },
  {
    title: "Earn Commissions",
    description: "You earn commissions based on your engagement and sales",
    image: "https://imgur.com/xoa6HSG.png",
    content: "Active participation in the platform rewards you with commissions from your artwork's success.",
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
        const { data: user } = await supabase
          .from("users")
          .select("dismissed_onboarding")
          .eq("wallet_address", address)
          .single();

        // Show dialog if user exists and hasn't dismissed onboarding
        if (user && !user.dismissed_onboarding) {
          setOpen(true);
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
        const { error } = await supabase
          .from("users")
          .update({ dismissed_onboarding: true })
          .eq("wallet_address", address);

        if (error) throw error;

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
      <DialogContent className="max-w-2xl p-0 gap-0 bg-gradient-to-br from-card via-card/95 to-primary/5 border-2 border-primary/20">
        {/* Header */}
        <DialogHeader className="relative p-6 pb-4 border-b border-border/50">
          <button
            onClick={() => setOpen(false)}
            className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </button>
          
          {/* Progress indicators */}
          <div className="flex gap-2 mb-4">
            {onboardingSteps.map((_, index) => (
              <div
                key={index}
                className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                  index === currentStep
                    ? "bg-primary"
                    : index < currentStep
                    ? "bg-primary/50"
                    : "bg-border"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-4">
            {currentStepData.image && (
              <img
                src={currentStepData.image}
                alt={currentStepData.title}
                className="w-16 h-16 rounded-full object-cover ring-2 ring-primary/20"
              />
            )}
            <div>
              <DialogTitle className="text-2xl font-bold text-foreground">
                {currentStepData.title}
              </DialogTitle>
              <DialogDescription className="text-muted-foreground mt-1">
                {currentStepData.description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Content */}
        <div className="p-6 min-h-[250px]">
          {currentStepData.content && (
            <p className="text-foreground/90 leading-relaxed text-base">
              {currentStepData.content}
            </p>
          )}

          {currentStepData.steps && (
            <ul className="space-y-3 mt-4">
              {currentStepData.steps.map((step, index) => (
                <li
                  key={index}
                  className="flex items-start gap-3 text-muted-foreground"
                >
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-semibold">
                    {index + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 pt-4 border-t border-border/50 space-y-4">
          {/* Don't show again checkbox */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="dontShowAgain"
              checked={dontShowAgain}
              onCheckedChange={(checked) => setDontShowAgain(checked as boolean)}
            />
            <label
              htmlFor="dontShowAgain"
              className="text-sm text-muted-foreground cursor-pointer"
            >
              Don't show this again
            </label>
          </div>

          {/* Navigation buttons */}
          <div className="flex justify-between gap-4">
            <Button
              variant="outline"
              onClick={handlePrevious}
              disabled={currentStep === 0}
              className="gap-2"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </Button>

            <Button
              onClick={handleNext}
              disabled={loading}
              className="gap-2"
            >
              {currentStep === onboardingSteps.length - 1 ? (
                loading ? "Saving..." : "Get Started"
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
