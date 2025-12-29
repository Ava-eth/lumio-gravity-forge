import { Sparkles, Clock, Trophy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface RewardSpotlightProps {
  reward: {
    id?: string;
    title: string;
    description: string;
    reward_amount: number;
    icon?: string;
    gradient_from?: string;
    gradient_to?: string;
    banner_image_url?: string;
    is_featured?: boolean;
    requirement_type?: string;
    requirement_value?: any;
  };
  onClaim?: () => void;
  isLoading?: boolean;
}

export function RewardSpotlight({ reward, onClaim, isLoading }: RewardSpotlightProps) {
  const gradientFrom = reward.gradient_from || '#F97316';
  const gradientTo = reward.gradient_to || '#FB923C';
  const hasBanner = !!reward.banner_image_url;

  return (
    <div className="group relative overflow-hidden rounded-3xl border-2 border-lumio-primary/30 shadow-2xl shadow-lumio-primary/20 hover:shadow-lumio-primary/40 transition-all duration-500 hover:scale-[1.02]">
      {/* Banner image or animated background */}
      {hasBanner ? (
        <>
          <div 
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${reward.banner_image_url})` }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/40" />
        </>
      ) : (
        <>
          <div className="absolute inset-0 bg-gradient-to-br from-lumio-primary/20 via-background to-lumio-secondary/20" />
          <div 
            className="absolute inset-0 opacity-30 animate-pulse"
            style={{
              background: `linear-gradient(135deg, ${gradientFrom}, ${gradientTo})`,
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent" />
        </>
      )}
      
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
      <div className="relative z-10 p-10">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6 mb-6">
          <div className="flex items-start gap-4">
            <div className="relative p-5 rounded-3xl bg-gradient-to-br from-lumio-primary/30 to-lumio-secondary/30 border-2 border-lumio-primary/50 shadow-xl group-hover:scale-110 group-hover:rotate-12 transition-all duration-500">
              <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-lumio-primary to-lumio-secondary opacity-0 group-hover:opacity-20 blur-xl transition-opacity duration-500" />
              <Trophy className="w-10 h-10 text-lumio-primary relative z-10" />
            </div>
            <div>
              <Badge 
                className="mb-3 px-4 py-1.5 bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20 border-2 border-lumio-primary/40 text-lumio-primary font-semibold text-sm rounded-full shadow-lg"
              >
                <Sparkles className="w-4 h-4 mr-1.5" />
                Featured Reward
              </Badge>
              <h2 className="text-4xl font-extrabold text-foreground leading-tight mb-1">{reward.title}</h2>
            </div>
          </div>
          
          <div className="text-right md:text-right animate-pulse-scale">
            <div className="inline-flex flex-col items-end p-6 rounded-2xl bg-gradient-to-br from-lumio-primary/20 to-lumio-secondary/20 border-2 border-lumio-primary/40 shadow-xl">
              <div className="text-5xl font-black bg-gradient-to-r from-lumio-primary via-orange-400 to-lumio-secondary bg-clip-text text-transparent">
                {reward.reward_amount}
              </div>
              <div className="text-base font-semibold text-muted-foreground mt-1">LP Tokens</div>
            </div>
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
            disabled={isLoading}
            className={cn(
              "group/btn relative overflow-hidden rounded-2xl px-10 py-7 text-xl font-bold",
              "bg-gradient-to-r from-lumio-primary via-orange-500 to-lumio-secondary bg-[length:200%_100%]",
              "hover:bg-right-center",
              "shadow-2xl shadow-lumio-primary/40",
              "transition-all duration-500",
              "hover:scale-110 hover:shadow-2xl hover:shadow-lumio-primary/60",
              "active:scale-105",
              "disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100"
            )}
            style={{
              background: `linear-gradient(135deg, ${gradientFrom}, ${gradientFrom}, ${gradientTo})`,
              backgroundSize: '200% 100%',
            }}
          >
            <Sparkles className="w-5 h-5 mr-2" />
            {isLoading ? 'Processing...' : 'Claim Reward'}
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
