import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveMintSpotlight } from "@/hooks/useLiveMintSpotlight";
import { Skeleton } from "@/components/ui/skeleton";
import { differenceInDays, differenceInHours, differenceInMinutes, differenceInSeconds, isPast, isFuture } from "date-fns";

// Countdown timer for live mint spotlight
function MintCountdown({ 
  startDate, 
  endDate 
}: { 
  startDate: string | null; 
  endDate: string | null;
}) {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [status, setStatus] = useState<'upcoming' | 'live' | 'ended'>('upcoming');

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date();
      const start = startDate ? new Date(startDate) : null;
      const end = endDate ? new Date(endDate) : null;

      // If no start date or already started
      if (!start || isPast(start)) {
        // If no end date or end is in the future = LIVE
        if (!end || isFuture(end)) {
          setStatus('live');
          if (end) {
            return {
              days: differenceInDays(end, now),
              hours: differenceInHours(end, now) % 24,
              minutes: differenceInMinutes(end, now) % 60,
              seconds: differenceInSeconds(end, now) % 60,
            };
          }
          return { days: 0, hours: 0, minutes: 0, seconds: 0 };
        } else {
          setStatus('ended');
          return { days: 0, hours: 0, minutes: 0, seconds: 0 };
        }
      }

      // Countdown to start
      setStatus('upcoming');
      return {
        days: differenceInDays(start, now),
        hours: differenceInHours(start, now) % 24,
        minutes: differenceInMinutes(start, now) % 60,
        seconds: differenceInSeconds(start, now) % 60,
      };
    };

    setTimeLeft(calculateTimeLeft());
    const timer = setInterval(() => setTimeLeft(calculateTimeLeft()), 1000);
    return () => clearInterval(timer);
  }, [startDate, endDate]);

  const formatNumber = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="flex flex-col items-center gap-2">
      <span className="text-sm md:text-base text-white/80 uppercase tracking-wider font-medium">
        {status === 'upcoming' ? 'STARTS IN:' : status === 'live' ? 'ENDS IN:' : 'ENDED'}
      </span>
      {status !== 'ended' && (
        <div className="flex items-center gap-1 md:gap-2 font-bold text-white text-lg md:text-2xl">
          <span>{formatNumber(timeLeft.days)}D:</span>
          <span>{formatNumber(timeLeft.hours)}H:</span>
          <span>{formatNumber(timeLeft.minutes)}M</span>
        </div>
      )}
    </div>
  );
}

export function LiveMintSpotlight() {
  const navigate = useNavigate();
  const { data: spotlight, isLoading } = useLiveMintSpotlight();

  const handleMintClick = () => {
    if (spotlight?.collection_address) {
      navigate(`/live/${spotlight.collection_address}`);
    }
  };

  if (isLoading) {
    return (
      <section className="container px-3 sm:px-4 mx-auto pt-4 pb-6">
        <div className="relative rounded-xl sm:rounded-2xl overflow-hidden">
          <Skeleton className="aspect-[16/9] sm:aspect-[21/9] md:aspect-[3/1] w-full" />
        </div>
      </section>
    );
  }

  if (!spotlight) {
    return null; // No active spotlight
  }

  return (
    <section className="container px-3 sm:px-4 mx-auto pt-4 pb-6">
      <div 
        className="relative rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer group"
        style={{ 
          boxShadow: '0 0 30px hsl(35 100% 50% / 0.4), 0 0 60px hsl(35 100% 50% / 0.2)',
        }}
        onClick={handleMintClick}
      >
        {/* Background Image */}
        <div className="relative aspect-[16/9] sm:aspect-[21/9] md:aspect-[3/1] w-full">
          <img 
            src={spotlight.banner_image} 
            alt={spotlight.title} 
            className="w-full h-full object-cover object-center"
          />
          
          {/* Gradient Overlays */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-transparent to-black/60" />
          
          {/* Content Container */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 py-6 md:py-10">
            {/* Title */}
            <h2 
              className="text-2xl sm:text-3xl md:text-5xl lg:text-6xl font-bold text-white mb-2 md:mb-4 tracking-wide drop-shadow-lg"
              style={{ 
                fontFamily: 'serif',
                textShadow: '2px 2px 4px rgba(0,0,0,0.8)'
              }}
            >
              {spotlight.title}
            </h2>
            
            {/* Subtitle/Description */}
            {spotlight.subtitle && (
              <p className="text-sm sm:text-base md:text-xl text-white/90 mb-4 md:mb-6 max-w-2xl drop-shadow">
                {spotlight.subtitle}
              </p>
            )}
            
            {/* Mint Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleMintClick();
              }}
              className="bg-transparent border-2 border-primary text-primary hover:bg-primary hover:text-black 
                         text-sm sm:text-base md:text-lg font-semibold 
                         px-6 py-2.5 sm:px-8 sm:py-3 md:px-10 md:py-4
                         rounded-lg transition-all transform hover:scale-105 
                         shadow-lg hover:shadow-primary/30
                         flex items-center gap-2"
            >
              {spotlight.button_text}
            </button>
            
            {/* Countdown Timer */}
            <div className="mt-4 md:mt-6">
              <MintCountdown 
                startDate={spotlight.mint_start_date} 
                endDate={spotlight.mint_end_date} 
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
