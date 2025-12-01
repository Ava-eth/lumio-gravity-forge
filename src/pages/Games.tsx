import { useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Gamepad2, Trophy, Swords, Car, CircleDot, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

const gameGenres = [
  { id: "all", name: "All Games", icon: Gamepad2 },
  { id: "rpg", name: "RPG", icon: Swords },
  { id: "action", name: "Action", icon: Zap },
  { id: "racing", name: "Racing", icon: Car },
  { id: "sports", name: "Sports", icon: CircleDot },
  { id: "strategy", name: "Strategy", icon: Trophy },
];

// --- 1. Removed all demo games ---
const demoGames: any[] = []; // Set to an empty array

export default function Games() {
  const [selectedGenre, setSelectedGenre] = useState("all");

  const filteredGames = selectedGenre === "all" ? demoGames : demoGames.filter((game) => game.genre === selectedGenre);

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, hsl(200 90% 50%) 0%, hsl(220 80% 45%) 50%, hsl(225 85% 35%) 100%)', backgroundAttachment: 'fixed' }}>
      <Navbar />

      {/* Hero Section */}
      <section className="relative py-20 px-4 bg-[url('https://imgur.com/wGlqzgN.png')]  border-b border-border">
        <div className="container mx-auto text-center">
          <div className="flex items-center justify-center gap-3 mb-6">
            <h1 className="text-5xl font-bold bg-white to-accent bg-clip-text">Gaming Hub</h1>
          </div>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
            Experience the future of gaming on Gravity Network. Play, earn, and own your in-game assets as collectibles.
          </p>
          <div className="flex gap-4 justify-center">
            <Badge variant="secondary" className="text-lg py-2 px-4">
              Play to Earn | NFT Powered
            </Badge>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar */}
          <aside className="lg:col-span-1">
            <Card className="sticky top-20 bg-lumio-surface border-border">
              <CardContent className="p-4">
                <h3 className="font-semibold mb-4 text-foreground">Game Genres</h3>
                <div className="space-y-2">
                  {gameGenres.map((genre) => {
                    const Icon = genre.icon;
                    return (
                      <button
                        key={genre.id}
                        className={cn(
                          "w-full flex items-center justify-start px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                          selectedGenre === genre.id
                            ? "bg-foreground text-background"
                            : "hover:bg-muted/50 text-foreground"
                        )}
                        onClick={() => setSelectedGenre(genre.id)}
                      >
                        <Icon className="w-4 h-4 mr-2" />
                        {genre.name}
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </aside>

          {/* Games Grid */}
          <div className="lg:col-span-3">
            <div className="mb-6">
              <h2 className="text-2xl font-bold mb-2">
                {selectedGenre === "all" ? "All Games" : gameGenres.find((g) => g.id === selectedGenre)?.name}
              </h2>
              <p className="text-muted-foreground">
                {filteredGames.length} game{filteredGames.length !== 1 ? "s" : ""} available
              </p>
            </div>

            {/* --- 2. This .map() block will now not render anything --- */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredGames.map((game) => (
                <Card
                  key={game.id}
                  className="group overflow-hidden bg-lumio-surface hover:bg-lumio-surface-hover border-border transition-all duration-300 hover:shadow-lg hover:shadow-primary/20"
                >
                  <div className="relative aspect-video overflow-hidden">
                    <img
                      src={game.image}
                      alt={game.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                    />
                    <Badge className="absolute top-3 right-3 bg-primary">{game.status}</Badge>
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-bold text-lg mb-2 group-hover:text-primary transition-colors">{game.title}</h3>
                    <p className="text-sm text-muted-foreground mb-4">{game.description}</p>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{game.genre.toUpperCase()}</Badge>
                        <span className="text-sm text-muted-foreground">{game.players} players</span>
                      </div>
                      <Button size="sm" className="bg-gradient-to-r from-primary to-accent">
                        Play Now
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* --- 3. This block will now always show (unless 'all' is selected and demoGames is empty) --- */}
            {filteredGames.length === 0 && (
              <div className="text-center py-12">
                <Gamepad2 className="w-16 h-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                <p className="text-muted-foreground">No games found in this genre yet.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
