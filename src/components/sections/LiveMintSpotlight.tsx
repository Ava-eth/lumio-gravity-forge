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
    <div className="flex flex-col items-center gap-0.5">
      <span 
        className="text-[10px] sm:text-xs uppercase tracking-wider font-medium"
        style={{ color: '#d4a855' }}
      >
        {status === 'upcoming' ? 'STARTS IN:' : status === 'live' ? 'ENDS IN:' : 'ENDED'}
      </span>
      {status !== 'ended' && (
        <div 
          className="flex items-center gap-0.5 font-bold text-xs sm:text-sm"
          style={{ color: '#d4a855' }}
        >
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
            fetchPriority="high"
            decoding="async"
          />
          
          {/* Light gradient overlay - only at bottom for button visibility */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
          
          {/* Content Container - positioned at bottom center with consistent spacing */}
          <div className="absolute inset-x-0 bottom-2 sm:bottom-3 md:bottom-4 flex flex-col items-center text-center px-4">
            {/* Mint Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleMintClick();
              }}
              className="text-xs sm:text-sm md:text-base font-semibold 
                         px-4 py-2 sm:px-5 sm:py-2.5 md:px-6 md:py-3
                         rounded-md transition-all transform hover:scale-105 
                         shadow-lg
                         flex items-center justify-center gap-2
                         whitespace-nowrap"
              style={{
                background: 'linear-gradient(180deg, #f5e6c8 0%, #d4a855 100%)',
                color: '#1a1a1a',
                border: '1px solid #d4a855',
              }}
            >
              {spotlight.button_text}
            </button>
            
            {/* Countdown Timer */}
            <div className="mt-1 sm:mt-2">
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
