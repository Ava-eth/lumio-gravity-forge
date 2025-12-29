import { Sparkles, Clock, Trophy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface RewardSpotlightProps {
  reward: {
    title: string;
    description: string;
    reward_amount: number;
    icon?: string;
    gradient_from?: string;
    gradient_to?: string;
    is_featured?: boolean;
    eligibility_requirements?: any;
  };
  onClaim?: () => void;
}

export function RewardSpotlight({ reward, onClaim }: RewardSpotlightProps) {
  const gradientFrom = reward.gradient_from || '#F97316';
  const gradientTo = reward.gradient_to || '#FB923C';

  return (
    <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-background to-background backdrop-blur-sm animate-fade-in">
      {/* Animated gradient background */}
      <div 
        className="absolute inset-0 opacity-20 animate-pulse"
        style={{
          background: `linear-gradient(135deg, ${gradientFrom}, ${gradientTo})`,
        }}
      />
      
      {/* Floating particles */}
      <div className="absolute inset-0 overflow-hidden">
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="absolute w-2 h-2 rounded-full bg-primary/30 animate-float"
            style={{
              left: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 2}s`,
              animationDuration: `${Math.random() * 3 + 2}s`,
            }}
          />
        ))}
      </div>

      {/* Content */}
      <div className="relative z-10 p-8">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-4 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/30 animate-wiggle">
              <Trophy className="w-8 h-8 text-primary" />
            </div>
            <div>
              <Badge 
                variant="outline" 
                className="mb-2 border-primary/30 bg-primary/10 text-primary"
              >
                <Sparkles className="w-3 h-3 mr-1" />
                Featured Reward
              </Badge>
              <h2 className="text-3xl font-bold text-foreground">{reward.title}</h2>
            </div>
          </div>
          
          <div className="text-right animate-pulse-scale">
            <div className="text-4xl font-bold bg-gradient-to-r from-primary to-orange-400 bg-clip-text text-transparent">
              {reward.reward_amount}
            </div>
            <div className="text-sm text-muted-foreground">LP Tokens</div>
          </div>
        </div>

        <p className="text-base text-muted-foreground mb-8 leading-relaxed">
          {reward.description}
        </p>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="w-4 h-4" />
              <span>Limited Time</span>
            </div>
          </div>
          
          <Button
            onClick={onClaim}
            size="lg"
            className={cn(
              "rounded-2xl px-8 py-6 text-lg font-semibold",
              "bg-gradient-to-r from-primary to-orange-500",
              "hover:from-primary/90 hover:to-orange-500/90",
              "shadow-lg shadow-primary/25",
              "transition-all duration-300",
              "hover:scale-105 hover:shadow-xl hover:shadow-primary/40"
            )}
            style={{
              background: `linear-gradient(135deg, ${gradientFrom}, ${gradientTo})`,
            }}
          >
            <Sparkles className="w-5 h-5 mr-2" />
            Claim Reward
          </Button>
        </div>
      </div>

      {/* Breathing border effect */}
      <div
        className="absolute inset-0 rounded-3xl border-2 pointer-events-none animate-pulse"
        style={{
          borderColor: gradientFrom,
        }}
      />
    </div>
  );
}
