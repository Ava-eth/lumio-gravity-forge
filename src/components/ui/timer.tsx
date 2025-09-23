import { useState, useEffect } from "react";
import { Clock } from "lucide-react";

interface TimerProps {
  endTime: bigint;
  onExpire?: () => void;
  className?: string;
}

export function Timer({ endTime, onExpire, className = "" }: TimerProps) {
  const [timeLeft, setTimeLeft] = useState<string>("");
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const updateTimer = () => {
      const now = Math.floor(Date.now() / 1000);
      const endTimeNumber = Number(endTime);
      const timeDiff = endTimeNumber - now;

      if (timeDiff <= 0) {
        setTimeLeft("Expired");
        setExpired(true);
        if (onExpire && !expired) {
          onExpire();
        }
        return;
      }

      const days = Math.floor(timeDiff / 86400);
      const hours = Math.floor((timeDiff % 86400) / 3600);
      const minutes = Math.floor((timeDiff % 3600) / 60);
      const seconds = timeDiff % 60;

      if (days > 0) {
        setTimeLeft(`${days}d ${hours}h ${minutes}m`);
      } else if (hours > 0) {
        setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      } else if (minutes > 0) {
        setTimeLeft(`${minutes}m ${seconds}s`);
      } else {
        setTimeLeft(`${seconds}s`);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [endTime, onExpire, expired]);

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <Clock className="w-3 h-3" />
      <span className={expired ? "text-destructive" : ""}>{timeLeft}</span>
    </div>
  );
}