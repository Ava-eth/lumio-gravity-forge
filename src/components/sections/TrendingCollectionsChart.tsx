import { useState, useEffect } from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { LineChart, Line, ResponsiveContainer } from "recharts";

export default function TrendingCollectionsChart() {
  const [timeframe, setTimeframe] = useState("1d");
  const [usdMode, setUsdMode] = useState(false);

  const [collections, setCollections] = useState([
    {
      name: "NodeMonkes",
      image: "https://i.seadn.io/gae/5be7dffae31c84ad6d9bb8f83aee73e02.png?w=100&h=100",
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
      image: "https://i.seadn.io/gae/4ce7fd0b1ef9b4d2b6eaf861bbf78331.png?w=100&h=100",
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
      image: "https://i.seadn.io/gae/a0191bffedab0b49dbe84d6d8cb541a9.png?w=100&h=100",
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
        })
      );
    }, 6000);
    return () => clearInterval(interval);
  }, []);

  return (
    <section className="relative py-6 px-[16px] space-y-4">
      {/* 🔹 Top Navigation */}
      <div className="flex justify-between items-center bg-[#050b17] rounded-lg px-4 py-2 border border-blue-800">
        <div className="flex items-center gap-3">
          <div className="relative flex items-center">
            <span className="font-semibold text-white bg-blue-700 px-3 py-1 rounded-full flex items-center gap-2">
             <PulseDot />
            </span>
          </div>
          {["Rare Sats"].map((tab) => (
            <button key={tab} className="text-gray-400 hover:text-white text-sm transition">
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1 text-sm text-gray-400">
            USD
            <input
              type="checkbox"
              checked={usdMode}
              onChange={() => setUsdMode(!usdMode)}
              className="accent-blue-600"
            />
          </label>
          {["10m", "1h", "6h", "1d", "7d", "30d"].map((t) => (
            <button
              key={t}
              onClick={() => setTimeframe(t)}
              className={`px-2 py-1 rounded-md text-sm ${
                timeframe === t ? "bg-pink-600 text-white" : "text-gray-400 hover:text-white"
              }`}
            >
              {t}
            </button>
          ))}
          <CustomButton>See all →</CustomButton>
        </div>
      </div>

      {/* 🔹 Collections Table */}
      <div className="overflow-x-auto rounded-lg border border-blue-800">
         <div className="flex justify-between items-center bg-[#050b17] rounded-lg px-4 py-2 border border-blue-800">
        <div className="flex items-center gap-3">
          <div className="relative flex items-center">
            <span className="font-semibold text-white bg-blue-700 px-3 py-1 rounded-full flex items-center gap-2">
             <PulseDot />
            </span>
          </div>
          {["Rare Sats"].map((tab) => (
            <button key={tab} className="text-gray-400 hover:text-white text-sm transition">
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1 text-sm text-gray-400">
            USD
            <input
              type="checkbox"
              checked={usdMode}
              onChange={() => setUsdMode(!usdMode)}
              className="accent-blue-600"
            />
          </label>
          {["10m", "1h", "6h", "1d", "7d", "30d"].map((t) => (
            <button
              key={t}
              onClick={() => setTimeframe(t)}
              className={`px-2 py-1 rounded-md text-sm ${
                timeframe === t ? "bg-pink-600 text-white" : "text-gray-400 hover:text-white"
              }`}
            >
              {t}
            </button>
          ))}
          <CustomButton>See all →</CustomButton>
        </div>
      </div>
        <table className="min-w-full text-sm">
          <thead className="bg-[#050b17] text-gray-400 uppercase text-xs">
            <tr>
              <th className="p-3 text-left">Name</th>
              <th className="p-3 text-right">Floor</th>
              <th className="p-3 text-right">Total Volume</th>
              <th className="p-3 text-right">Market Cap</th>
              <th className="p-3 text-right">Floor 1d %</th>
              <th className="p-3 text-right">Volume 1d</th>
              <th className="p-3 text-right">Vol 1d %</th>
              <th className="p-3 text-right">Sales 1d</th>
              <th className="p-3 text-right">Listed</th>
              <th className="p-3 text-right">Owners</th>
              <th className="p-3 text-right">Last 1d</th>
            </tr>
          </thead>
          <tbody>
            {collections.map((col, i) => (
              <tr key={i} className="border-b border-blue-800 hover:bg-[#0b1225] transition">
                <td className="p-3 flex items-center gap-3">
                  <img src={col.image} alt={col.name} className="w-8 h-8 rounded-md" />
                  <span className="font-semibold text-white">{col.name}</span>
                </td>
                <td className="p-3 text-right text-gray-300">{col.floor} BTC</td>
                <td className="p-3 text-right text-gray-300">{col.volume} BTC</td>
                <td className="p-3 text-right text-gray-300">{col.marketCap} BTC</td>
                <td className={`p-3 text-right font-semibold ${col.floorChange >= 0 ? "text-green-400" : "text-red-400"}`}>
                  <div className="flex items-center justify-end gap-1">
                    {col.floorChange >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                    {col.floorChange}%
                  </div>
                </td>
                <td className="p-3 text-right text-gray-300">{col.volume1d} BTC</td>
                <td className={`p-3 text-right font-semibold ${col.volumeChange >= 0 ? "text-green-400" : "text-red-400"}`}>
                  <div className="flex items-center justify-end gap-1">
                    {col.volumeChange >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                    {col.volumeChange}%
                  </div>
                </td>
                <td className="p-3 text-right text-gray-300">{col.sales}</td>
                <td className="p-3 text-right text-gray-300">{col.listed}</td>
                <td className="p-3 text-right text-gray-300">{col.owners}</td>
                <td className="p-3 text-right w-[100px]">
                  <ResponsiveContainer width="100%" height={30}>
                    <LineChart data={col.trend.map((v, idx) => ({ x: idx, y: v }))}>
                      <Line
                        type="monotone"
                        dataKey="y"
                        stroke={col.floorChange >= 0 ? "#00FF88" : "#FF4444"}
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
      style={{ animation: "pulse 1.5s infinite ease-in-out" }}
    />
  );
}

// 🔸 Custom Button (no imports)
function CustomButton({ children }: { children: React.ReactNode }) {
  return (
    <button className="bg-pink-600 hover:bg-pink-700 text-white text-sm px-4 py-1 rounded-md font-medium transition active:scale-95">
      {children}
    </button>
  );
}
