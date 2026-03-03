import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BarChart3, TrendingUp, TrendingDown, Activity } from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
} from "recharts";
import { format, parseISO } from "date-fns";
import { useDegenPriceHistory, type PricePoint } from "@/hooks/useDegenTokens";
import { cn } from "@/lib/utils";

type Interval = "1m" | "5m" | "15m" | "1h" | "4h" | "1d";
type PriceUnit = "usd" | "g";

interface DegenPriceChartProps {
  tokenAddress: string;
  tokenSymbol?: string;
  className?: string;
  compact?: boolean;
}

const INTERVALS: { value: Interval; label: string }[] = [
  { value: "1m", label: "1M" },
  { value: "5m", label: "5M" },
  { value: "15m", label: "15M" },
  { value: "1h", label: "1H" },
  { value: "4h", label: "4H" },
  { value: "1d", label: "1D" },
];

function formatPrice(value: number, unit: PriceUnit): string {
  if (unit === "g") {
    if (value < 0.000001) return value.toExponential(2) + " G";
    if (value < 0.01) return value.toFixed(6) + " G";
    if (value < 1) return value.toFixed(4) + " G";
    return value.toFixed(2) + " G";
  }
  if (value < 0.001) return "$" + value.toExponential(2);
  if (value < 0.01) return "$" + value.toFixed(6);
  if (value < 1) return "$" + value.toFixed(4);
  return "$" + value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatVolume(value: number): string {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(1) + "M";
  if (value >= 1_000) return (value / 1_000).toFixed(1) + "K";
  return value.toFixed(1);
}

function formatTimeLabel(time: string, interval: Interval): string {
  try {
    const d = parseISO(time);
    switch (interval) {
      case "1m":
      case "5m":
      case "15m":
        return format(d, "HH:mm");
      case "1h":
      case "4h":
        return format(d, "MMM d HH:mm");
      case "1d":
        return format(d, "MMM d");
      default:
        return format(d, "MMM d HH:mm");
    }
  } catch {
    return time;
  }
}

export function DegenPriceChart({ tokenAddress, tokenSymbol, className, compact }: DegenPriceChartProps) {
  const [interval, setInterval] = useState<Interval>("1h");
  const [priceUnit, setPriceUnit] = useState<PriceUnit>("usd");

  const { points, isLoading, error } = useDegenPriceHistory(tokenAddress, interval, 120);

  const chartData = useMemo(
    () =>
      points.map((p) => ({
        ...p,
        price: priceUnit === "usd" ? p.priceUsd : p.priceG,
        timeLabel: formatTimeLabel(p.time, interval),
      })),
    [points, priceUnit, interval]
  );

  // Price movement
  const priceChange = useMemo(() => {
    if (chartData.length < 2) return 0;
    const first = chartData[0].price;
    const last = chartData[chartData.length - 1].price;
    if (!first) return 0;
    return ((last - first) / first) * 100;
  }, [chartData]);

  const isPositive = priceChange >= 0;
  const gradientId = `priceGradient_${tokenAddress?.slice(0, 8)}`;
  const strokeColor = isPositive ? "#22c55e" : "#ef4444";
  const gradientStartColor = isPositive ? "#22c55e" : "#ef4444";

  const height = compact ? 200 : 320;

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            {tokenSymbol ? `${tokenSymbol} Price` : "Price Chart"}
            {chartData.length > 0 && (
              <Badge variant={isPositive ? "default" : "destructive"} className="text-xs font-mono ml-1">
                {isPositive ? <TrendingUp className="h-3 w-3 mr-1" /> : <TrendingDown className="h-3 w-3 mr-1" />}
                {isPositive ? "+" : ""}
                {priceChange.toFixed(2)}%
              </Badge>
            )}
          </CardTitle>

          <div className="flex items-center gap-1">
            {/* Price unit toggle */}
            <div className="flex border border-border rounded-md overflow-hidden mr-2">
              <button
                onClick={() => setPriceUnit("usd")}
                className={cn(
                  "px-2 py-1 text-xs font-medium transition-colors",
                  priceUnit === "usd"
                    ? "bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:bg-accent"
                )}
              >
                USD
              </button>
              <button
                onClick={() => setPriceUnit("g")}
                className={cn(
                  "px-2 py-1 text-xs font-medium transition-colors",
                  priceUnit === "g"
                    ? "bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:bg-accent"
                )}
              >
                G
              </button>
            </div>

            {/* Interval selector */}
            <div className="flex border border-border rounded-md overflow-hidden">
              {INTERVALS.map((iv) => (
                <button
                  key={iv.value}
                  onClick={() => setInterval(iv.value)}
                  className={cn(
                    "px-2 py-1 text-xs font-medium transition-colors",
                    interval === iv.value
                      ? "bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:bg-accent"
                  )}
                >
                  {iv.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pb-3 pt-0">
        {isLoading ? (
          <div className="flex items-center justify-center" style={{ height }}>
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : error || chartData.length === 0 ? (
          <div className="flex items-center justify-center text-muted-foreground" style={{ height }}>
            <div className="text-center">
              <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-medium">No price data yet</p>
              <p className="text-xs">Chart updates after trades occur</p>
            </div>
          </div>
        ) : (
          <div style={{ height }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={gradientStartColor} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={gradientStartColor} stopOpacity={0} />
                  </linearGradient>
                </defs>

                <CartesianGrid strokeDasharray="3 3" className="stroke-border/20" vertical={false} />

                <XAxis
                  dataKey="timeLabel"
                  tick={{ fontSize: 10 }}
                  className="fill-muted-foreground"
                  tickLine={false}
                  minTickGap={40}
                />

                <YAxis
                  yAxisId="price"
                  orientation="right"
                  tick={{ fontSize: 10 }}
                  className="fill-muted-foreground"
                  tickFormatter={(v) => formatPrice(v, priceUnit)}
                  domain={["auto", "auto"]}
                  width={65}
                />

                {!compact && (
                  <YAxis
                    yAxisId="volume"
                    orientation="left"
                    tick={{ fontSize: 10 }}
                    className="fill-muted-foreground"
                    tickFormatter={(v) => formatVolume(v) + " G"}
                    width={55}
                  />
                )}

                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    color: "hsl(var(--foreground))",
                    fontSize: "12px",
                  }}
                  formatter={(value: number, name: string) => {
                    if (name === "price") return [formatPrice(value, priceUnit), "Price"];
                    if (name === "volumeG") return [formatVolume(value) + " G", "Volume"];
                    return [value, name];
                  }}
                  labelFormatter={(label) => label}
                />

                {!compact && (
                  <Bar
                    yAxisId="volume"
                    dataKey="volumeG"
                    fill="hsl(var(--primary))"
                    opacity={0.15}
                    radius={[2, 2, 0, 0]}
                  />
                )}

                <Area
                  yAxisId="price"
                  type="monotone"
                  dataKey="price"
                  stroke={strokeColor}
                  strokeWidth={2}
                  fill={`url(#${gradientId})`}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, fill: "hsl(var(--background))" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Sparkline (mini chart for table rows) ──────────────────────

interface SparklineProps {
  data: number[];
  positive?: boolean;
  width?: number;
  height?: number;
}

export function PriceSparkline({ data, positive, width = 80, height = 32 }: SparklineProps) {
  if (!data || data.length < 2) {
    return <div style={{ width, height }} className="bg-muted/30 rounded" />;
  }

  const isUp = positive ?? data[data.length - 1] >= data[0];
  const color = isUp ? "#22c55e" : "#ef4444";

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - ((v - min) / range) * (height - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <polyline fill="none" stroke={color} strokeWidth="1.5" points={points} />
    </svg>
  );
}
