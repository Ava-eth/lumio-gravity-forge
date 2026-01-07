import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Clock, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useWallet } from '@/hooks/useWallet';

// CSS-only "Nano Banana" Art: The Lumio Core
// No images, just pure code.

interface LumioCoreProps {
  onClaim?: () => Promise<void>;
  nextClaimTime?: Date | null;
  lpAmount?: number;
}

export function LumioCore({ onClaim, nextClaimTime, lpAmount = 100 }: LumioCoreProps) {
  const { isConnected } = useWallet();
  const [isHovered, setIsHovered] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [particles, setParticles] = useState<{id: number, x: number, y: number, color: string}[]>([]);
  const { toast } = useToast();

  // Cooldown logic
  const now = new Date();
  const isAvailable = !nextClaimTime || nextClaimTime <= now;
  const timeLeft = nextClaimTime ? Math.max(0, nextClaimTime.getTime() - now.getTime()) : 0;
  
  // Format time left
  const hours = Math.floor(timeLeft / (1000 * 60 * 60));
  const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));

  const handleClaim = async () => {
    if (!isConnected) {
      toast({ title: "Connect Wallet", description: "Connect your wallet to harness the core!", variant: "destructive" });
      return;
    }
    if (!isAvailable) {
      toast({ title: "Core Unstable", description: "The core is recharging. Come back later!", variant: "default" });
      return;
    }

    setIsClaiming(true);
    
    // Generate particles
    const newParticles = Array.from({ length: 12 }).map((_, i) => ({
      id: i,
      x: 0,
      y: 0,
      color: i % 2 === 0 ? '#F97316' : '#FFD700'
    }));
    setParticles(newParticles);

    // Simulate API call or use prop
    if (onClaim) {
      await onClaim();
    } else {
      await new Promise(r => setTimeout(r, 2000)); // Default mock delay
      toast({ title: "Core Stabilized!", description: `You extracted ${lpAmount} LP!`, className: "bg-lumio-primary text-white border-0" });
    }

    setIsClaiming(false);
    setParticles([]);
  };

  return (
    <div className="relative w-full max-w-4xl mx-auto my-8 overflow-hidden rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-2xl">
      {/* Background Grid */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000_70%,transparent_100%)]" />

      <div className="relative flex flex-col md:flex-row items-center justify-between p-8 md:p-12 gap-8">
        
        {/* The Core Visual */}
        <div className="relative group cursor-pointer" 
             onMouseEnter={() => setIsHovered(true)}
             onMouseLeave={() => setIsHovered(false)}
             onClick={handleClaim}
        >
          {/* Outer Ring */}
          <motion.div 
            className="w-48 h-48 rounded-full border border-lumio-primary/20 relative flex items-center justify-center"
            animate={{ rotate: isAvailable ? 360 : 0 }}
            transition={{ duration: isHovered ? 4 : 20, repeat: Infinity, ease: "linear" }}
          >
            {/* Energy arc */}
            <div className="absolute inset-0 rounded-full border-t-2 border-r-2 border-lumio-primary/50 blur-[2px]" />
          </motion.div>

          {/* Middle Ring */}
          <motion.div 
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full border border-yellow-500/20"
            animate={{ rotate: isAvailable ? -360 : 0 }}
            transition={{ duration: isHovered ? 3 : 15, repeat: Infinity, ease: "linear" }}
          >
            <div className="absolute inset-0 rounded-full border-b-2 border-l-2 border-yellow-500/50 blur-[1px]" />
          </motion.div>

          {/* Inner Core */}
          <motion.div 
            className={cn(
              "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full flex items-center justify-center transition-all duration-500",
              isAvailable 
                ? "bg-gradient-to-br from-lumio-primary via-orange-600 to-yellow-500 shadow-[0_0_50px_rgba(249,115,22,0.6)]" 
                : "bg-neutral-800 shadow-[inset_0_0_20px_rgba(0,0,0,0.5)] border border-white/5"
            )}
            animate={isAvailable ? { scale: isHovered ? 1.1 : [1, 1.05, 1], filter: isHovered ? "brightness(1.2)" : "brightness(1)" } : {}}
            transition={isAvailable ? { duration: 2, repeat: Infinity } : {}}
          >
             {isClaiming ? (
                 <Zap className="w-10 h-10 text-white animate-pulse" />
             ) : isAvailable ? (
                 <div className="text-white font-black text-xl drop-shadow-md">LP</div>
             ) : (
                 <Clock className="w-8 h-8 text-white/20" />
             )}
          </motion.div>

          {/* Particles */}
          <AnimatePresence>
            {isClaiming && particles.map(p => (
              <motion.div
                key={p.id}
                initial={{ x: 0, y: 0, opacity: 1 }}
                animate={{ 
                  x: (Math.random() - 0.5) * 200, 
                  y: (Math.random() - 0.5) * 200, 
                  opacity: 0,
                  scale: 0 
                }}
                transition={{ duration: 0.8 }}
                className="absolute top-1/2 left-1/2 w-2 h-2 rounded-full"
                style={{ backgroundColor: p.color }}
              />
            ))}
          </AnimatePresence>
        </div>

        {/* Text Content */}
        <div className="flex-1 text-center md:text-left space-y-4 max-w-md">
           <div className="space-y-2">
             <div className="flex items-center justify-center md:justify-start gap-2">
                <Badge variant="outline" className="border-lumio-primary/30 text-lumio-primary bg-lumio-primary/5 uppercase tracking-widest text-[10px]">Daily Reward</Badge>
                {isAvailable && <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                </span>}
             </div>
             
             <h2 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-lumio-primary/80 to-white">
                The Lumio Core
             </h2>
             <p className="text-muted-foreground font-medium">
                Stabilize the core daily to extract pure LP energy. The activity helps maintain the Gravity Forge network.
             </p>
           </div>

           <div className="flex flex-col sm:flex-row items-center gap-4 justify-center md:justify-start pt-4">
              <Button 
                size="lg" 
                className={cn(
                    "min-w-40 font-bold text-base transition-all duration-500",
                    isAvailable 
                        ? "bg-gradient-to-r from-lumio-primary to-orange-600 hover:shadow-[0_0_30px_rgba(249,115,22,0.5)] hover:scale-105" 
                        : "bg-neutral-800 text-neutral-500 hover:bg-neutral-800 cursor-not-allowed"
                )}
                onClick={handleClaim}
                disabled={!isAvailable || isClaiming}
              >
                  {isClaiming ? "Stabilizing..." : isAvailable ? "Extract +100 LP" : `Recharging ${hours}h ${minutes}m`}
              </Button>
              
              {!isConnected && (
                  <p className="text-xs text-red-400 font-medium">Wallet required</p>
              )}
           </div>
        </div>

        {/* Stats Panel */}
        <div className="hidden lg:block w-48 p-4 rounded-xl bg-black/20 border border-white/5 backdrop-blur-sm">
           <div className="space-y-4">
              <div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Status</div>
                  <div className={cn("font-bold flex items-center gap-2", isAvailable ? "text-green-500" : "text-orange-500")}>
                      {isAvailable ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                      {isAvailable ? "Ready" : "Charging"}
                  </div>
              </div>
              <div>
                   <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Energy Output</div>
                   <div className="text-xl font-black text-white">
                       100 <span className="text-xs font-normal text-lumio-primary">LP/day</span>
                   </div>
              </div>
           </div>
        </div>

      </div>
    </div>
  );
}
