import { useState } from 'react';
import { motion } from 'framer-motion';
import { Palette, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

// The Lumio Core Visual - CSS-only "Nano Banana" Art
function LumioCoreVisual({ isHovered }: { isHovered: boolean }) {
  return (
    <div className="relative w-36 h-36 md:w-44 md:h-44">
      {/* Outer Ring */}
      <motion.div 
        className="absolute inset-0 rounded-full border border-lumio-primary/30"
        animate={{ rotate: 360 }}
        transition={{ duration: isHovered ? 6 : 20, repeat: Infinity, ease: "linear" }}
      >
        {/* Energy arc */}
        <div className="absolute inset-0 rounded-full border-t-2 border-r-2 border-lumio-primary/60 blur-[2px]" />
      </motion.div>

      {/* Middle Ring */}
      <motion.div 
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 md:w-32 md:h-32 rounded-full border border-yellow-500/20"
        animate={{ rotate: -360 }}
        transition={{ duration: isHovered ? 5 : 15, repeat: Infinity, ease: "linear" }}
      >
        <div className="absolute inset-0 rounded-full border-b-2 border-l-2 border-yellow-500/40 blur-[1px]" />
      </motion.div>

      {/* Inner Core */}
      <motion.div 
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 md:w-24 md:h-24 rounded-full flex items-center justify-center bg-gradient-to-br from-lumio-primary via-orange-600 to-yellow-500"
        animate={{ 
          scale: isHovered ? 1.15 : [1, 1.08, 1],
          boxShadow: isHovered 
            ? '0 0 60px rgba(249, 115, 22, 0.8), 0 0 100px rgba(249, 115, 22, 0.4)' 
            : ['0 0 40px rgba(249, 115, 22, 0.5)', '0 0 60px rgba(249, 115, 22, 0.7)', '0 0 40px rgba(249, 115, 22, 0.5)']
        }}
        transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
      >
        <div className="text-white font-black text-lg md:text-xl drop-shadow-lg">LP</div>
      </motion.div>
    </div>
  );
}

// Animated Floating Particle
function FloatingParticle({ delay, x, size }: { delay: number; x: number; size: number }) {
  return (
    <motion.div
      className="absolute rounded-full bg-lumio-primary/40"
      style={{
        width: size,
        height: size,
        left: `${x}%`,
        bottom: '-10%',
      }}
      animate={{
        y: [0, -400],
        opacity: [0, 0.8, 0.8, 0],
        scale: [0.5, 1, 1, 0.3],
      }}
      transition={{
        duration: 4 + Math.random() * 2,
        delay,
        repeat: Infinity,
        ease: "easeOut",
      }}
    />
  );
}

// Animated Light Beam
function LightBeam({ angle, delay }: { angle: number; delay: number }) {
  return (
    <motion.div
      className="absolute top-1/2 left-1/2 w-1 h-40 origin-bottom"
      style={{
        background: 'linear-gradient(to top, rgba(249, 115, 22, 0.3), transparent)',
        transform: `rotate(${angle}deg)`,
      }}
      animate={{
        opacity: [0, 0.6, 0],
        scaleY: [0.5, 1, 0.5],
      }}
      transition={{
        duration: 3,
        delay,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    />
  );
}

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
  const [isHovered, setIsHovered] = useState(false);

  return (
    <motion.div 
      className="group relative overflow-hidden rounded-3xl border border-lumio-primary/20 shadow-2xl shadow-lumio-primary/10 hover:shadow-lumio-primary/30 transition-all duration-700"
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      whileHover={{ scale: 1.01 }}
    >
      {/* Deep Black Background */}
      <div className="absolute inset-0 bg-[#0a0a0a]" />
      
      {/* Subtle Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:50px_50px] opacity-50" />
      
      {/* Radial Gradient Glow from Center-Left */}
      <motion.div 
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 60% 80% at 15% 50%, ${gradientFrom}15, transparent 60%)`,
        }}
        animate={{
          opacity: isHovered ? 1 : 0.6,
        }}
        transition={{ duration: 0.5 }}
      />

      {/* Animated Light Beams */}
      <div className="absolute top-0 left-[15%] overflow-hidden pointer-events-none opacity-40">
        {[0, 30, -30, 60, -60].map((angle, i) => (
          <LightBeam key={i} angle={angle} delay={i * 0.4} />
        ))}
      </div>

      {/* Floating Particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(12)].map((_, i) => (
          <FloatingParticle 
            key={i} 
            delay={i * 0.5} 
            x={5 + Math.random() * 90}
            size={3 + Math.random() * 4}
          />
        ))}
      </div>

      {/* Content */}
      <div className="relative z-10 p-8 md:p-10 flex flex-col md:flex-row items-center gap-8">
        
        {/* Left: Lumio Core Visual */}
        <div className="flex-shrink-0">
          <LumioCoreVisual isHovered={isHovered} />
        </div>

        {/* Center: Info */}
        <div className="flex-1 text-center md:text-left space-y-4">
          <div className="space-y-2">
            <Badge 
              variant="outline" 
              className="border-lumio-primary/40 text-lumio-primary bg-lumio-primary/10 uppercase tracking-widest text-[10px] font-bold px-3 py-1"
            >
              <Palette className="w-3 h-3 mr-1.5" />
              Featured Reward
            </Badge>
            
            <h2 className="text-3xl md:text-4xl font-black text-white leading-tight">
              {reward.title}
            </h2>
            
            <p className="text-muted-foreground font-medium leading-relaxed max-w-lg">
              {reward.description}
            </p>
          </div>

          <div className="flex items-center gap-4 justify-center md:justify-start pt-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
              <Clock className="w-3.5 h-3.5" />
              <span>Limited Time</span>
            </div>
          </div>
        </div>

        {/* Right: LP Amount Display */}
        <div className="flex-shrink-0">
          <motion.div 
            className="relative p-6 rounded-2xl bg-[#121212] border border-lumio-primary/20 shadow-xl"
            animate={{
              boxShadow: isHovered 
                ? '0 0 30px rgba(249, 115, 22, 0.2)' 
                : '0 0 15px rgba(249, 115, 22, 0.1)'
            }}
          >
            <div className="text-center">
              <div className="text-5xl md:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-b from-lumio-primary via-orange-500 to-yellow-500">
                {reward.reward_amount}
              </div>
              <div className="text-sm font-bold text-lumio-primary/70 uppercase tracking-wider mt-1">
                LP Tokens
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Bottom Accent Line */}
      <motion.div 
        className="absolute bottom-0 left-0 right-0 h-[2px]"
        style={{
          background: `linear-gradient(90deg, transparent, ${gradientFrom}, transparent)`,
        }}
        animate={{
          opacity: [0.3, 0.7, 0.3],
        }}
        transition={{ duration: 3, repeat: Infinity }}
      />
    </motion.div>
  );
}