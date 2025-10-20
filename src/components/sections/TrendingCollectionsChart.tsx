import { useState, useEffect } from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { LineChart, Line, ResponsiveContainer } from "recharts";
export default function TrendingCollectionsChart() {
  const [timeframe, setTimeframe] = useState("1d");
  const [usdMode, setUsdMode] = useState(false);
  const [collections, setCollections] = useState([
    {
      name: "NodeMonkes",
      image: "https://imgur.com/uApRB0q.png?w=100&h=100",
      floor: 0.036,
      volume: 5200,
      marketCap: 361,
      floorChange: 3.7,
      volume1d: 0.473,
      volumeChange: -37.7,
      sales: 13,
      listed: 1816,
      owners: 4888,
      trend: [0.2, 0.3, 0.45, 0.5, 0.48, 0.52, 0.55, 0.58],
    },
    {
      name: "Bitcoin Puppets",
      image: "https://imgur.com/uApRB0q.png?w=100&h=100",
      floor: 0.02,
      volume: 3500,
      marketCap: 200,
      floorChange: -6.0,
      volume1d: 0.465,
      volumeChange: 16.8,
      sales: 23,
      listed: 1280,
      owners: 6274,
      trend: [0.6, 0.5, 0.55, 0.48, 0.47, 0.46, 0.45, 0.44],
    },
    {
      name: "Ordinal Maxi Biz",
      image: "https://imgur.com/uApRB0q.png?w=100&h=100",
      floor: 0.016,
      volume: 2200,
      marketCap: 140.4,
      floorChange: 4.7,
      volume1d: 0.096,
      volumeChange: 52.2,
      sales: 5,
      listed: 785,
      owners: 5719,
      trend: [0.3, 0.32, 0.31, 0.33, 0.38, 0.45, 0.47, 0.5],
    },
  ]);

  // 🔄 Simulate live updates
  useEffect(() => {
    const interval = setInterval(() => {
      setCollections((prev) =>
        prev.map((col) => {
          const randomChange = (Math.random() - 0.5) * 2;
          const newFloor = Math.max(0.001, col.floor + randomChange / 100);
          return {
            ...col,
            floor: parseFloat(newFloor.toFixed(3)),
            floorChange: parseFloat(randomChange.toFixed(2)),
            trend: [...col.trend.slice(1), newFloor],
          };
        }),
      );
    }, 6000);
    return () => clearInterval(interval);
  }, []);
  return (
    <section className="relative py-6 px-[16px] space-y-4">
      <div className="text-center mb-8">
        <h2 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
          Trending Collections
        </h2>
      </div>

      {/* 🔹 Collections Table */}
      <div className="overflow-x-auto rounded-lg border border-blue-220 bg-lumio-surface/50 backdrop-blur-sm">
        <div className="flex justify-between items-center bg-lumio-surface/80 px-4 py-3 border-b border-blue-220">
          <div className="flex items-center gap-3">
            {["Live Stats"].map((tab) => (
              <span key={tab} className="text-sm font-medium text-foreground">{tab}</span>
            ))}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <label className="flex items-center gap-1 text-sm text-muted-foreground">
              USD
              <input
                type="checkbox"
                checked={usdMode}
                onChange={() => setUsdMode(!usdMode)}
                className="accent-lumio-primary cursor-pointer"
              />
            </label>
            {["10m", "1h", "6h", "1d", "7d", "30d"].map((t) => (
              <button
                key={t}
                onClick={() => setTimeframe(t)}
                className={`px-3 py-1 rounded-md text-sm font-medium transition-all duration-200 ${
                  timeframe === t 
                    ? "bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white shadow-lg shadow-lumio-primary/30" 
                    : "text-muted-foreground hover:text-foreground hover:bg-lumio-surface"
                }`}
              >
                {t}
              </button>
            ))}
            <CustomButton>View All →</CustomButton>
          </div>
        </div>
        <table className="min-w-full text-sm">
          <thead className="bg-lumio-surface/60 text-muted-foreground uppercase text-xs border-b border-blue-220">
            <tr>
              <th className="p-4 text-left font-semibold">Collection</th>
              <th className="p-4 text-right font-semibold">Floor Price</th>
              <th className="p-4 text-right font-semibold">Total Volume</th>
              <th className="p-4 text-right font-semibold">Market Cap</th>
              <th className="p-4 text-right font-semibold">Floor 24h %</th>
              <th className="p-4 text-right font-semibold">Volume 24h</th>
              <th className="p-4 text-right font-semibold">Vol 24h %</th>
              <th className="p-4 text-right font-semibold">Sales</th>
              <th className="p-4 text-right font-semibold">Listed</th>
              <th className="p-4 text-right font-semibold">Owners</th>
              <th className="p-4 text-right font-semibold">Trend</th>
            </tr>
          </thead>
          <tbody className="bg-background/50">
            {collections.map((col, i) => (
              <tr key={i} className="border-b border-blue-220 hover:bg-lumio-surface/60 transition-all duration-200 cursor-pointer">
                <td className="p-4 flex items-center gap-3">
                  <div className="relative">
                    <img src={col.image} alt={col.name} className="w-10 h-10 rounded-lg border border-blue-220" />
                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-lumio-primary rounded-full border-2 border-background"></div>
                  </div>
                  <div>
                    <span className="font-semibold text-foreground block">{col.name}</span>
                    <span className="text-xs text-muted-foreground">#{i + 1} Trending</span>
                  </div>
                </td>
                <td className="p-4 text-right">
                  <span className="font-medium text-foreground">{col.floor} G</span>
                </td>
                <td className="p-4 text-right">
                  <span className="text-muted-foreground">{col.volume} G</span>
                </td>
                <td className="p-4 text-right">
                  <span className="text-muted-foreground">{col.marketCap} G</span>
                </td>
                <td
                  className={`p-4 text-right font-semibold ${col.floorChange >= 0 ? "text-green-400" : "text-red-400"}`}
                >
                  <div className="flex items-center justify-end gap-1">
                    {col.floorChange >= 0 ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
                    {col.floorChange}%
                  </div>
                </td>
                <td className="p-4 text-right">
                  <span className="text-muted-foreground">{col.volume1d} G</span>
                </td>
                <td
                  className={`p-4 text-right font-semibold ${col.volumeChange >= 0 ? "text-green-400" : "text-red-400"}`}
                >
                  <div className="flex items-center justify-end gap-1">
                    {col.volumeChange >= 0 ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
                    {col.volumeChange}%
                  </div>
                </td>
                <td className="p-4 text-right">
                  <span className="text-muted-foreground">{col.sales}</span>
                </td>
                <td className="p-4 text-right">
                  <span className="text-muted-foreground">{col.listed}</span>
                </td>
                <td className="p-4 text-right">
                  <span className="text-muted-foreground">{col.owners}</span>
                </td>
                <td className="p-4 text-right w-[120px]">
                  <ResponsiveContainer width="100%" height={40}>
                    <LineChart
                      data={col.trend.map((v, idx) => ({
                        x: idx,
                        y: v,
                      }))}
                    >
                      <Line
                        type="monotone"
                        dataKey="y"
                        stroke={col.floorChange >= 0 ? "hsl(var(--lumio-primary))" : "#ef4444"}
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 🔹 Inline Styles for Animation */}
      <style>{`
        @keyframes pulse {
          0% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.4); opacity: 0.6; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </section>
  );
}

// 🔸 Custom Pulse Dot (no Framer)
function PulseDot() {
  return (
    <span
      className="inline-block w-2 h-2 bg-green-400 rounded-full ml-1"
      style={{
        animation: "pulse 1.5s infinite ease-in-out",
      }}
    />
  );
}

// 🔸 Custom Button (using design system)
function CustomButton({ children }: { children: React.ReactNode }) {
  return (
    <button className="bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:shadow-lg hover:shadow-lumio-primary/30 text-white text-sm px-4 py-2 rounded-md font-medium transition-all duration-200 active:scale-95">
      {children}
    </button>
  );
}
