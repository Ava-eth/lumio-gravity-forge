import { useMemo } from "react";

interface MiniSparklineProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  trend?: "up" | "down" | "neutral";
}

export function MiniSparkline({ 
  data, 
  width = 60, 
  height = 24,
  trend = "neutral"
}: MiniSparklineProps) {
  const pathData = useMemo(() => {
    if (!data || data.length === 0) return "";
    
    const max = Math.max(...data);
    const min = Math.min(...data);
    const range = max - min || 1;
    
    const points = data.map((value, index) => {
      const x = (index / (data.length - 1)) * width;
      const y = height - ((value - min) / range) * height;
      return `${x},${y}`;
    });
    
    return `M ${points.join(" L ")}`;
  }, [data, width, height]);

  const color = trend === "up" 
    ? "rgb(34, 197, 94)" // green-500
    : trend === "down" 
    ? "rgb(239, 68, 68)" // red-500
    : "rgb(148, 163, 184)"; // slate-400

  if (!data || data.length < 2) {
    return (
      <div 
        style={{ width, height }} 
        className="flex items-center justify-center text-muted-foreground text-xs"
      >
        -
      </div>
    );
  }

  return (
    <svg width={width} height={height} className="inline-block">
      <path
        d={pathData}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
