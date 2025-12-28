import { useState, useEffect } from 'react';
import { Star, Sparkles, Trophy, Crown, Gift, Zap } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface SpotlightReward {
  id: string;
  title: string;
  description: string;
  lp_amount: number;
  image_url?: string;
  badge_text?: string;
  gradient_from?: string;
  gradient_to?: string;
}

interface RewardSpotlightProps {
  reward: SpotlightReward;
  onClaim?: () => void;
  canClaim?: boolean;
}

const FLOATING_ICONS = [
  { Icon: Star, delay: 0, duration: 3 },
  { Icon: Sparkles, delay: 0.5, duration: 4 },
  { Icon: Trophy, delay: 1, duration: 3.5 },
  { Icon: Crown, delay: 1.5, duration: 4.5 },
  { Icon: Gift, delay: 0.8, duration: 3.8 },
  { Icon: Zap, delay: 1.2, duration: 3.2 },
];

export function RewardSpotlight({ reward, onClaim, canClaim = false }: RewardSpotlightProps) {
  const [particleKey, setParticleKey] = useState(0);

  // Refresh particles periodically for continuous animation
  useEffect(() => {
    const interval = setInterval(() => {
      setParticleKey(prev => prev + 1);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const gradientFrom = reward.gradient_from || '#F97316';
  const gradientTo = reward.gradient_to || '#DC2626';

  return (
    <div className="relative w-full overflow-hidden rounded-3xl mb-8">
      {/* Animated gradient background */}
      <div 
        className="absolute inset-0 opacity-20"
        style={{
          background: `linear-gradient(135deg, ${gradientFrom}, ${gradientTo})`,
          animation: 'gradient-shift 8s ease infinite',
        }}
      />
      
      {/* Floating particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {FLOATING_ICONS.map(({ Icon, delay, duration }, idx) => (
          <div
            key={`${particleKey}-${idx}`}
            className="absolute opacity-10"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animation: `float-particle ${duration}s ease-in-out ${delay}s infinite`,
            }}
          >
            <Icon className="w-8 h-8 text-lumio-primary" />
          </div>
        ))}
      </div>

      {/* Main content */}
      <Card className="relative border-none bg-gradient-to-br from-card/90 via-card/95 to-card/90 backdrop-blur-xl shadow-2xl">
        <div className="flex flex-col md:flex-row items-center gap-8 p-8 md:p-12">
          {/* Left side - Image */}
          {reward.image_url && (
            <div className="relative flex-shrink-0">
              <div className="absolute inset-0 bg-lumio-primary/20 rounded-3xl blur-2xl animate-pulse-glow" />
              <div className="relative w-32 h-32 md:w-48 md:h-48 rounded-3xl bg-gradient-to-br from-lumio-primary/10 to-lumio-secondary/10 flex items-center justify-center border-2 border-lumio-primary/20 shadow-xl">
                <img 
                  src={reward.image_url} 
                  alt={reward.title}
                  className="w-24 h-24 md:w-36 md:h-36 object-contain drop-shadow-2xl"
                />
              </div>
            </div>
          )}

          {/* Right side - Content */}
          <div className="flex-1 text-center md:text-left space-y-4">
            {/* Badge */}
            {reward.badge_text && (
              <Badge 
                className="text-xs px-3 py-1 bg-lumio-primary/20 text-lumio-primary border-lumio-primary/30 animate-pulse-subtle"
              >
                <Sparkles className="w-3 h-3 mr-1" />
                {reward.badge_text}
              </Badge>
            )}

            {/* Title */}
            <h2 className="text-3xl md:text-5xl font-black leading-tight">
              <span 
                className="bg-gradient-to-r bg-clip-text text-transparent animate-gradient-text"
                style={{
                  backgroundImage: `linear-gradient(90deg, ${gradientFrom}, ${gradientTo}, ${gradientFrom})`,
                  backgroundSize: '200% auto',
                }}
              >
                {reward.title}
              </span>
            </h2>

            {/* Description */}
            <p className="text-base md:text-lg text-muted-foreground max-w-2xl">
              {reward.description}
            </p>

            {/* LP Amount */}
            <div className="flex items-center gap-3 justify-center md:justify-start">
              <div className="flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20 border-2 border-lumio-primary/30 backdrop-blur-sm">
                <Trophy className="w-5 h-5 text-lumio-primary" />
                <span className="text-2xl font-black text-lumio-primary">
                  +{reward.lp_amount}
                </span>
                <span className="text-sm font-medium text-muted-foreground">LP</span>
              </div>
            </div>

            {/* CTA Button */}
            {onClaim && (
              <Button
                size="lg"
                onClick={onClaim}
                disabled={!canClaim}
                className={cn(
                  "px-8 py-6 text-lg font-bold rounded-2xl shadow-xl transition-all duration-300",
                  canClaim 
                    ? "bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:scale-105 hover:shadow-2xl hover:shadow-lumio-primary/50" 
                    : "opacity-50 cursor-not-allowed"
                )}
              >
                <Gift className="w-5 h-5 mr-2" />
                Claim Reward
              </Button>
            )}
          </div>
        </div>
      </Card>

      <style>{`
        @keyframes gradient-shift {
          0%, 100% { transform: translateX(0) translateY(0); }
          25% { transform: translateX(-5%) translateY(-5%); }
          50% { transform: translateX(0) translateY(-10%); }
          75% { transform: translateX(5%) translateY(-5%); }
        }

        @keyframes float-particle {
          0%, 100% { 
            transform: translateY(0) rotate(0deg);
            opacity: 0;
          }
          10% { opacity: 0.1; }
          50% { 
            transform: translateY(-30px) rotate(180deg);
            opacity: 0.15;
          }
          90% { opacity: 0.1; }
        }

        @keyframes pulse-glow {
          0%, 100% { opacity: 0.2; transform: scale(1); }
          50% { opacity: 0.3; transform: scale(1.1); }
        }

        @keyframes pulse-subtle {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(0.98); }
        }

        @keyframes gradient-text {
          0% { background-position: 0% center; }
          50% { background-position: 100% center; }
          100% { background-position: 0% center; }
        }

        .animate-gradient-text {
          animation: gradient-text 3s ease infinite;
        }

        .animate-pulse-glow {
          animation: pulse-glow 2s ease-in-out infinite;
        }

        .animate-pulse-subtle {
          animation: pulse-subtle 2s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
