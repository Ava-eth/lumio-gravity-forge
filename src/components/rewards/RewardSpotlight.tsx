import { Palette, Clock, Trophy, Sparkles } from 'lucide-react';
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
export function RewardSpotlight({
  reward,
  onClaim,
  isLoading
}: RewardSpotlightProps) {
  const gradientFrom = reward.gradient_from || '#F97316';
  const gradientTo = reward.gradient_to || '#FB923C';
  const hasBanner = !!reward.banner_image_url;
  return <div className="group relative overflow-hidden rounded-[2rem] border border-white/10 shadow-2xl transition-all duration-500">
      
      {/* Animated Glow Behind */}
      <div className="absolute -inset-1 bg-gradient-to-r from-lumio-primary via-white/20 to-lumio-secondary opacity-30 blur-2xl group-hover:opacity-50 transition-opacity duration-1000" />
      
      {/* Main Container */}
      <div className="relative h-full bg-[#121212]/90 backdrop-blur-xl rounded-[2rem] overflow-hidden">
        
        {/* Background Effects */}
        {hasBanner ? (
          <>
             <div className="absolute inset-0 bg-cover bg-center transition-transform duration-[20s] group-hover:scale-110" style={{
               backgroundImage: `url(${reward.banner_image_url})`
             }} />
             <div className="absolute inset-0 bg-gradient-to-r from-[#121212] via-[#121212]/90 to-transparent" />
          </>
        ) : (
          <>
             <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-gradient-to-br from-lumio-primary/10 to-transparent rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3" />
             <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-gradient-to-tr from-lumio-secondary/10 to-transparent rounded-full blur-[80px] translate-y-1/3 -translate-x-1/4" />
          </>
        )}

        {/* Content Grid */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 p-8 md:p-12 items-center">
            
            {/* Left Content */}
            <div className="md:col-span-8 space-y-6">
               <div className="flex items-start gap-4">
                  <div className="relative group/icon">
                     <div className="absolute inset-0 bg-lumio-primary/50 blur-xl opacity-50 group-hover/icon:opacity-100 transition-opacity duration-500" />
                     <div className="relative p-4 rounded-2xl bg-gradient-to-br from-white/10 to-transparent border border-white/10 backdrop-blur-md">
                        <Trophy className="w-8 h-8 text-lumio-primary drop-shadow-[0_0_10px_rgba(249,115,22,0.5)]" />
                     </div>
                  </div>
                  <div>
                     <Badge variant="outline" className="mb-2 bg-lumio-primary/10 text-lumio-primary border-lumio-primary/30 px-3 py-1 text-xs uppercase tracking-widest font-bold">
                        Featured Reward
                     </Badge>
                     <h2 className="text-4xl md:text-5xl font-black text-white tracking-tight leading-none mb-2 drop-shadow-lg">
                        {reward.title}
                     </h2>
                  </div>
               </div>

               <p className="text-lg text-muted-foreground/90 leading-relaxed max-w-2xl font-medium">
                  {reward.description}
               </p>

               <div className="flex flex-wrap items-center gap-4 pt-2">
                  <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/5 backdrop-blur-sm">
                     <Clock className="w-4 h-4 text-orange-400" />
                     <span className="text-sm font-medium text-orange-200">Limited Time Offer</span>
                  </div>
                  <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/5 backdrop-blur-sm">
                     <Sparkles className="w-4 h-4 text-yellow-400" />
                     <span className="text-sm font-medium text-yellow-200">Bonus Multiplier Active</span>
                  </div>
               </div>
            </div>

            {/* Right Content / CTA */}
            <div className="md:col-span-4 flex flex-col items-center justify-center md:items-end space-y-6 relative">
               {/* LP Amount Orb */}
               <div className="relative group/orb">
                  <div className="absolute inset-0 bg-lumio-primary/20 blur-[50px] rounded-full group-hover/orb:bg-lumio-primary/30 transition-all duration-500" />
                  <div className="relative p-8 rounded-full border border-white/10 bg-white/5 backdrop-blur-xl shadow-2xl flex flex-col items-center justify-center w-48 h-48 md:w-56 md:h-56">
                     <span className="text-sm font-bold text-muted-foreground uppercase tracking-widest mb-1">Reward</span>
                     <div className="flex items-baseline gap-1">
                        <span className="text-6xl md:text-7xl font-black bg-gradient-to-b from-white via-white to-gray-400 bg-clip-text text-transparent drop-shadow-sm">
                           {reward.reward_amount}
                        </span>
                     </div>
                     <span className="text-xl font-bold text-lumio-primary mt-1">LP Tokens</span>
                  </div>
               </div>
            </div>
        </div>

        {/* Bottom Shimmer Line */}
        <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-lumio-primary/50 to-transparent opacity-50" />
        
        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-20">
             <div className="flex flex-col items-center gap-3">
               <div className="w-8 h-8 rounded-full border-2 border-lumio-primary border-t-transparent animate-spin" />
               <span className="text-sm font-bold text-white tracking-widest">CLAIMING...</span>
             </div>
          </div>
        )}
      </div>
    </div>;
}