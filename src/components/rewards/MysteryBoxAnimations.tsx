import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, useAnimation } from 'framer-motion';
import { Package, Sparkles, Zap, Gift, Crown, Star, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

// Rarity color configurations
export const RARITY_CONFIG = {
  common: {
    color: '#6B7280',
    gradient: 'from-gray-500/20 to-gray-600/10',
    glow: 'shadow-gray-500/30',
    text: 'text-gray-400',
    particles: '#9CA3AF',
    label: 'Common',
  },
  uncommon: {
    color: '#22C55E',
    gradient: 'from-green-500/20 to-emerald-600/10',
    glow: 'shadow-green-500/30',
    text: 'text-green-500',
    particles: '#4ADE80',
    label: 'Uncommon',
  },
  rare: {
    color: '#3B82F6',
    gradient: 'from-blue-500/20 to-indigo-600/10',
    glow: 'shadow-blue-500/30',
    text: 'text-blue-500',
    particles: '#60A5FA',
    label: 'Rare',
  },
  epic: {
    color: '#A855F7',
    gradient: 'from-purple-500/20 to-violet-600/10',
    glow: 'shadow-purple-500/30',
    text: 'text-purple-500',
    particles: '#C084FC',
    label: 'Epic',
  },
  legendary: {
    color: '#EAB308',
    gradient: 'from-yellow-500/20 to-amber-600/10',
    glow: 'shadow-yellow-500/30',
    text: 'text-yellow-500',
    particles: '#FDE047',
    label: 'Legendary',
  },
};

// Floating particle component
function Particle({ 
  delay, 
  duration, 
  color, 
  size = 4,
  startX,
  startY,
}: { 
  delay: number; 
  duration: number; 
  color: string;
  size?: number;
  startX: number;
  startY: number;
}) {
  return (
    <motion.div
      className="absolute rounded-full pointer-events-none"
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        boxShadow: `0 0 ${size * 2}px ${color}`,
        left: `${startX}%`,
        top: `${startY}%`,
      }}
      initial={{ opacity: 0, scale: 0 }}
      animate={{
        opacity: [0, 1, 1, 0],
        scale: [0, 1, 1.5, 0],
        y: [0, -100 - Math.random() * 100],
        x: [(Math.random() - 0.5) * 100],
      }}
      transition={{
        duration,
        delay,
        repeat: Infinity,
        repeatDelay: Math.random() * 2,
        ease: 'easeOut',
      }}
    />
  );
}

// Sparkle burst effect
function SparkleBurst({ color, count = 12 }: { color: string; count?: number }) {
  return (
    <div className="absolute inset-0 pointer-events-none">
      {Array.from({ length: count }).map((_, i) => {
        const angle = (i / count) * 360;
        const distance = 80 + Math.random() * 40;
        return (
          <motion.div
            key={i}
            className="absolute w-2 h-2 rounded-full"
            style={{
              backgroundColor: color,
              boxShadow: `0 0 10px ${color}`,
              left: '50%',
              top: '50%',
            }}
            initial={{ 
              x: 0, 
              y: 0, 
              scale: 0, 
              opacity: 1 
            }}
            animate={{
              x: Math.cos(angle * Math.PI / 180) * distance,
              y: Math.sin(angle * Math.PI / 180) * distance,
              scale: [0, 1.5, 0],
              opacity: [1, 1, 0],
            }}
            transition={{
              duration: 0.8,
              ease: 'easeOut',
            }}
          />
        );
      })}
    </div>
  );
}

// Glowing orb background
function GlowOrb({ color, size = 200 }: { color: string; size?: number }) {
  return (
    <motion.div
      className="absolute rounded-full pointer-events-none"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle, ${color}40 0%, transparent 70%)`,
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
      }}
      animate={{
        scale: [1, 1.2, 1],
        opacity: [0.5, 0.8, 0.5],
      }}
      transition={{
        duration: 2,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
    />
  );
}

// Mystery Box Card with hover effects
interface MysteryBoxDisplayProps {
  name: string;
  description?: string;
  lpCost: number;
  imageUrl?: string;
  themeColor?: string;
  minItems?: number;
  maxItems?: number;
  canAfford: boolean;
  isPurchasing: boolean;
  onPurchase: () => void;
  disabled?: boolean;
}

export function MysteryBoxDisplay({
  name,
  description,
  lpCost,
  imageUrl,
  themeColor = '#F97316',
  minItems = 1,
  maxItems = 1,
  canAfford,
  isPurchasing,
  onPurchase,
  disabled,
}: MysteryBoxDisplayProps) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <motion.div
      className={cn(
        "relative overflow-hidden rounded-2xl border-2 transition-colors cursor-pointer",
        "bg-gradient-to-br from-background via-background to-muted/30",
        canAfford ? "border-border hover:border-lumio-primary/50" : "border-red-500/30",
        disabled && "opacity-50 cursor-not-allowed"
      )}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      whileHover={{ scale: disabled ? 1 : 1.02 }}
      whileTap={{ scale: disabled ? 1 : 0.98 }}
    >
      {/* Background glow */}
      <motion.div
        className="absolute inset-0 opacity-0"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${themeColor}30 0%, transparent 60%)`,
        }}
        animate={{ opacity: isHovered ? 1 : 0 }}
      />

      {/* Floating particles on hover */}
      <AnimatePresence>
        {isHovered && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {Array.from({ length: 8 }).map((_, i) => (
              <Particle
                key={i}
                delay={i * 0.2}
                duration={2}
                color={themeColor}
                size={3 + Math.random() * 3}
                startX={20 + Math.random() * 60}
                startY={80 + Math.random() * 20}
              />
            ))}
          </div>
        )}
      </AnimatePresence>

      <div className="relative p-5 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">{name}</h3>
          <motion.div
            animate={{ rotate: isHovered ? 360 : 0 }}
            transition={{ duration: 0.5 }}
          >
            <Sparkles className="w-5 h-5" style={{ color: themeColor }} />
          </motion.div>
        </div>

        {description && (
          <p className="text-sm text-muted-foreground line-clamp-2">{description}</p>
        )}

        {/* Box Image */}
        <div className="relative aspect-square rounded-xl overflow-hidden bg-gradient-to-br from-muted/50 to-muted/20">
          <GlowOrb color={themeColor} size={150} />
          
          {imageUrl ? (
            <motion.img
              src={imageUrl}
              alt={name}
              className="relative w-full h-full object-contain z-10"
              animate={{ 
                y: isHovered ? -5 : 0,
                rotate: isHovered ? [0, -2, 2, 0] : 0,
              }}
              transition={{ duration: 0.3 }}
            />
          ) : (
            <motion.div 
              className="relative flex items-center justify-center w-full h-full z-10"
              animate={{ 
                y: isHovered ? -5 : 0,
                scale: isHovered ? 1.1 : 1,
              }}
            >
              <Package className="w-20 h-20" style={{ color: themeColor }} />
            </motion.div>
          )}

          {/* Shine effect */}
          <motion.div
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent"
            style={{ transform: 'skewX(-20deg)' }}
            animate={{
              x: isHovered ? ['−200%', '200%'] : '−200%',
            }}
            transition={{ duration: 0.8 }}
          />
        </div>

        {/* Stats */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground flex items-center gap-1">
              <Zap className="w-3 h-3" /> Cost
            </span>
            <motion.span 
              className={cn(
                "font-bold px-2 py-0.5 rounded-full text-xs",
                canAfford 
                  ? "bg-lumio-primary/20 text-lumio-primary" 
                  : "bg-red-500/20 text-red-500"
              )}
              animate={{ scale: isHovered ? 1.05 : 1 }}
            >
              {lpCost.toLocaleString()} LP
            </motion.span>
          </div>
          
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground flex items-center gap-1">
              <Gift className="w-3 h-3" /> Rewards
            </span>
            <span className="font-medium">
              {minItems === maxItems ? `${minItems}` : `${minItems}-${maxItems}`} item{maxItems > 1 ? 's' : ''}
            </span>
          </div>
        </div>

        {/* Purchase Button */}
        <motion.button
          className={cn(
            "w-full py-3 px-4 rounded-xl font-semibold text-sm transition-all",
            "bg-gradient-to-r from-lumio-primary to-lumio-secondary",
            "hover:shadow-lg hover:shadow-lumio-primary/25",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            "flex items-center justify-center gap-2"
          )}
          onClick={onPurchase}
          disabled={disabled || isPurchasing || !canAfford}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          {isPurchasing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Purchasing...
            </>
          ) : (
            <>
              <Package className="w-4 h-4" />
              {canAfford ? `Purchase for ${lpCost} LP` : 'Insufficient LP'}
            </>
          )}
        </motion.button>
      </div>
    </motion.div>
  );
}

// Box Opening Animation Component
interface BoxOpeningAnimationProps {
  isOpen: boolean;
  boxName: string;
  boxImage?: string;
  themeColor?: string;
  onAnimationComplete?: () => void;
}

export function BoxOpeningAnimation({
  isOpen,
  boxName,
  boxImage,
  themeColor = '#F97316',
  onAnimationComplete,
}: BoxOpeningAnimationProps) {
  const [phase, setPhase] = useState<'idle' | 'shaking' | 'opening' | 'burst'>('idle');
  const controls = useAnimation();

  useEffect(() => {
    if (isOpen) {
      runOpeningSequence();
    }
  }, [isOpen]);

  const runOpeningSequence = async () => {
    // Phase 1: Shake
    setPhase('shaking');
    await controls.start({
      x: [0, -10, 10, -10, 10, -5, 5, 0],
      rotate: [0, -5, 5, -5, 5, -2, 2, 0],
      transition: { duration: 0.8 },
    });

    // Phase 2: Float up and glow
    setPhase('opening');
    await controls.start({
      y: -30,
      scale: 1.1,
      transition: { duration: 0.5, ease: 'easeOut' },
    });

    // Phase 3: Burst open
    setPhase('burst');
    await controls.start({
      scale: [1.1, 1.3, 0],
      opacity: [1, 1, 0],
      transition: { duration: 0.4 },
    });

    onAnimationComplete?.();
  };

  return (
    <div className="relative w-full aspect-square flex items-center justify-center">
      {/* Background glow */}
      <motion.div
        className="absolute inset-0 rounded-2xl"
        style={{
          background: `radial-gradient(circle, ${themeColor}40 0%, transparent 60%)`,
        }}
        animate={{
          scale: phase === 'opening' || phase === 'burst' ? [1, 1.5] : 1,
          opacity: phase === 'burst' ? [0.8, 0] : 0.5,
        }}
        transition={{ duration: 0.5 }}
      />

      {/* Box */}
      <motion.div
        className="relative z-10"
        animate={controls}
        initial={{ scale: 1, y: 0 }}
      >
        {boxImage ? (
          <img src={boxImage} alt={boxName} className="w-48 h-48 object-contain" />
        ) : (
          <Package className="w-48 h-48" style={{ color: themeColor }} />
        )}
      </motion.div>

      {/* Sparkle burst on open */}
      <AnimatePresence>
        {phase === 'burst' && (
          <SparkleBurst color={themeColor} count={20} />
        )}
      </AnimatePresence>

      {/* Floating particles during shake */}
      {phase === 'shaking' && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {Array.from({ length: 12 }).map((_, i) => (
            <Particle
              key={i}
              delay={i * 0.1}
              duration={1.5}
              color={themeColor}
              size={4}
              startX={30 + Math.random() * 40}
              startY={60 + Math.random() * 30}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// Reward Reveal Animation
interface RewardRevealProps {
  reward: {
    name: string;
    description?: string;
    rarity: keyof typeof RARITY_CONFIG;
    imageUrl?: string;
    glowColor?: string;
    rewardType: string;
    valueData: any;
  };
  index: number;
  total: number;
  onComplete?: () => void;
}

export function RewardReveal({ reward, index, total, onComplete }: RewardRevealProps) {
  const [revealed, setRevealed] = useState(false);
  const rarityConfig = RARITY_CONFIG[reward.rarity] || RARITY_CONFIG.common;
  const glowColor = reward.glowColor || rarityConfig.color;

  useEffect(() => {
    const timer = setTimeout(() => {
      setRevealed(true);
    }, index * 400 + 200);

    return () => clearTimeout(timer);
  }, [index]);

  useEffect(() => {
    if (revealed && index === total - 1) {
      const timer = setTimeout(onComplete, 1000);
      return () => clearTimeout(timer);
    }
  }, [revealed, index, total, onComplete]);

  const getRewardIcon = () => {
    switch (reward.rewardType) {
      case 'lp_boost':
        return <Zap className="w-8 h-8" />;
      case 'lp_gain':
        return <Sparkles className="w-8 h-8" />;
      case 'g_token':
        return <Star className="w-8 h-8" />;
      case 'nft':
      case 'legendary':
        return <Crown className="w-8 h-8" />;
      default:
        return <Gift className="w-8 h-8" />;
    }
  };

  return (
    <motion.div
      className="relative"
      initial={{ opacity: 0, scale: 0.5, y: 50 }}
      animate={revealed ? { 
        opacity: 1, 
        scale: 1, 
        y: 0 
      } : {}}
      transition={{ 
        type: 'spring', 
        stiffness: 300, 
        damping: 20,
        delay: index * 0.2 
      }}
    >
      {/* Card container */}
      <div
        className={cn(
          "relative p-6 rounded-2xl border-2 overflow-hidden",
          "bg-gradient-to-br",
          rarityConfig.gradient
        )}
        style={{ borderColor: glowColor }}
      >
        {/* Animated glow background */}
        <motion.div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${glowColor}30 0%, transparent 60%)`,
          }}
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.5, 0.8, 0.5],
          }}
          transition={{
            duration: 2,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />

        {/* Sparkle burst on reveal */}
        <AnimatePresence>
          {revealed && (
            <SparkleBurst color={glowColor} count={16} />
          )}
        </AnimatePresence>

        {/* Content */}
        <div className="relative z-10 text-center space-y-4">
          {/* Rarity badge */}
          <motion.div
            className={cn(
              "inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold uppercase",
              "bg-black/30 backdrop-blur-sm"
            )}
            style={{ color: glowColor }}
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
          >
            <Star className="w-3 h-3" />
            {rarityConfig.label}
          </motion.div>

          {/* Icon/Image */}
          <motion.div
            className="flex justify-center"
            animate={{ 
              y: [0, -5, 0],
              rotate: reward.rarity === 'legendary' ? [0, 5, -5, 0] : 0,
            }}
            transition={{ 
              duration: 2, 
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            {reward.imageUrl ? (
              <img 
                src={reward.imageUrl} 
                alt={reward.name} 
                className="w-20 h-20 object-contain"
              />
            ) : (
              <div 
                className="w-20 h-20 rounded-full flex items-center justify-center"
                style={{ 
                  background: `linear-gradient(135deg, ${glowColor}40, ${glowColor}20)`,
                  color: glowColor,
                }}
              >
                {getRewardIcon()}
              </div>
            )}
          </motion.div>

          {/* Reward name */}
          <h3 className="text-xl font-bold">{reward.name}</h3>

          {/* Description */}
          {reward.description && (
            <p className="text-sm text-muted-foreground">{reward.description}</p>
          )}

          {/* Value display */}
          {reward.valueData && (
            <div className="text-lg font-semibold" style={{ color: glowColor }}>
              {reward.rewardType === 'lp_boost' && (
                <span>{reward.valueData.multiplier}x LP for {reward.valueData.duration_days} days</span>
              )}
              {reward.rewardType === 'lp_gain' && (
                <span>+{reward.valueData.amount?.toLocaleString()} LP</span>
              )}
              {reward.rewardType === 'g_token' && (
                <span>+{reward.valueData.amount} G Tokens</span>
              )}
            </div>
          )}
        </div>

        {/* Shine effect */}
        <motion.div
          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none"
          style={{ transform: 'skewX(-20deg)' }}
          initial={{ x: '-200%' }}
          animate={revealed ? { x: '200%' } : {}}
          transition={{ duration: 1, delay: 0.3 }}
        />
      </div>
    </motion.div>
  );
}

// Multi-reward reveal grid
interface MultiRewardRevealProps {
  rewards: RewardRevealProps['reward'][];
  onAllRevealed?: () => void;
}

export function MultiRewardReveal({ rewards, onAllRevealed }: MultiRewardRevealProps) {
  const [allRevealed, setAllRevealed] = useState(false);

  const handleComplete = useCallback(() => {
    if (!allRevealed) {
      setAllRevealed(true);
      onAllRevealed?.();
    }
  }, [allRevealed, onAllRevealed]);

  return (
    <div className={cn(
      "grid gap-4",
      rewards.length === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
    )}>
      {rewards.map((reward, index) => (
        <RewardReveal
          key={index}
          reward={reward}
          index={index}
          total={rewards.length}
          onComplete={index === rewards.length - 1 ? handleComplete : undefined}
        />
      ))}
    </div>
  );
}
