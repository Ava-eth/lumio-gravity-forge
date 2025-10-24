import { useState, useEffect } from "react";

export function useAuctionTimer(endTime: bigint | number) {
  const [timeLeft, setTimeLeft] = useState<string>("");

  useEffect(() => {
    const updateTimer = () => {
      const now = Math.floor(Date.now() / 1000);
      const endTimeNum = Number(endTime);
      const timeDiff = endTimeNum - now;

      if (timeDiff <= 0) {
        setTimeLeft("Ended");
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
      } else {
        setTimeLeft(`${minutes}m ${seconds}s`);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [endTime]);

  return timeLeft;
}
