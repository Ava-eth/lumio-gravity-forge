import { useEffect, useState } from "react";
import { ArrowUp, ArrowDown } from "lucide-react";

export default function TrendingCollectionsChart() {
  const [collections, setCollections] = useState([
    {
      name: "NodeMonkes",
      image:
        "https://i.seadn.io/gae/5be7dffae31c84ad6d9bb8f83aee73e02.png?w=100&h=100",
      floor: 0.036,
      volume: 5200,
      marketCap: 361,
      floorChange: 3.7,
      volume1d: 0.473,
      volumeChange: -37.7,
      sales: 13,
      listed: 1816,
      owners: 4888,
    },
    {
      name: "Bitcoin Puppets",
      image:
        "https://i.seadn.io/gae/4ce7fd0b1ef9b4d2b6eaf861bbf78331.png?w=100&h=100",
      floor: 0.02,
      volume: 3500,
      marketCap: 200,
      floorChange: -6.0,
      volume1d: 0.465,
      volumeChange: 16.8,
      sales: 23,
      listed: 1280,
      owners: 6274,
    },
    {
      name: "Ordinal Maxi Biz",
      image:
        "https://i.seadn.io/gae/a0191bffedab0b49dbe84d6d8cb541a9.png?w=100&h=100",
      floor: 0.016,
      volume: 2200,
      marketCap: 140.4,
      floorChange: 4.7,
      volume1d: 0.096,
      volumeChange: 52.2,
      sales: 5,
      listed: 785,
      owners: 5719,
    },
  ]);

  return (
    <section className="p-6 bg-[#0b0b0e] rounded-2xl text-white shadow-lg mt-6">
      <h2 className="text-2xl font-bold mb-4">Trending Collections</h2>

      <div className="overflow-x-auto rounded-lg border border-gray-800">
        <table className="min-w-full text-sm">
          <thead className="bg-[#121216] text-gray-400 uppercase text-xs">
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
            </tr>
          </thead>

          <tbody>
            {collections.map((col, i) => (
              <tr
                key={i}
                className="border-b border-gray-800 hover:bg-[#16161b] transition"
              >
                <td className="p-3 flex items-center gap-3">
                  <img
                    src={col.image}
                    alt={col.name}
                    className="w-8 h-8 rounded-md"
                  />
                  <span className="font-semibold">{col.name}</span>
                </td>

                <td className="p-3 text-right">{col.floor} BTC</td>
                <td className="p-3 text-right">{col.volume} BTC</td>
                <td className="p-3 text-right">{col.marketCap} BTC</td>

                {/* Floor 1d % */}
                <td
                  className={`p-3 text-right font-semibold ${
                    col.floorChange >= 0 ? "text-green-400" : "text-red-400"
                  }`}
                >
                  <div className="flex items-center justify-end gap-1">
                    {col.floorChange >= 0 ? (
                      <ArrowUp className="w-3 h-3" />
                    ) : (
                      <ArrowDown className="w-3 h-3" />
                    )}
                    {col.floorChange}%
                  </div>
                </td>

                <td className="p-3 text-right">{col.volume1d} BTC</td>

                {/* Volume 1d % */}
                <td
                  className={`p-3 text-right font-semibold ${
                    col.volumeChange >= 0 ? "text-green-400" : "text-red-400"
                  }`}
                >
                  <div className="flex items-center justify-end gap-1">
                    {col.volumeChange >= 0 ? (
                      <ArrowUp className="w-3 h-3" />
                    ) : (
                      <ArrowDown className="w-3 h-3" />
                    )}
                    {col.volumeChange}%
                  </div>
                </td>

                <td className="p-3 text-right">{col.sales}</td>
                <td className="p-3 text-right">{col.listed}</td>
                <td className="p-3 text-right">{col.owners}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
