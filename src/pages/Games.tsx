import { useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Gamepad2, Trophy, Swords, Car, CircleDot, Zap } from "lucide-react";

const gameGenres = [
  { id: "all", name: "All Games", icon: Gamepad2 },
  { id: "rpg", name: "RPG", icon: Swords },
  { id: "action", name: "Action", icon: Zap },
  { id: "racing", name: "Racing", icon: Car },
  { id: "sports", name: "Sports", icon: CircleDot },
  { id: "strategy", name: "Strategy", icon: Trophy },
];

const demoGames = [
  {
    id: 1,
    title: "Gravity Quest",
    genre: "rpg",
    description: "Epic blockchain RPG with NFT characters",
    image: "/placeholder.svg",
    players: "1.2k",
    status: "Coming Soon",
  },
  {
    id: 2,
    title: "Speed Racers",
    genre: "racing",
    description: "High-speed NFT racing on Gravity",
    image: "/placeholder.svg",
    players: "850",
    status: "Beta",
  },
  {
    id: 3,
    title: "Battle Arena",
    genre: "action",
    description: "PvP battles with NFT weapons",
    image: "/placeholder.svg",
    players: "2.5k",
    status: "Live",
  },
];

export default function Games() {
  const [selectedGenre, setSelectedGenre] = useState("all");

  const filteredGames = selectedGenre === "all" 
    ? demoGames 
    : demoGames.filter(game => game.genre === selectedGenre);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero Section */}
      <section className="relative py-20 px-4 bg-gradient-to-br from-primary/20 via-background to-accent/20 border-b border-border">
        <div className="container mx-auto text-center">
          <div className="flex items-center justify-center gap-3 mb-6">
            <Gamepad2 className="w-12 h-12 text-primary" />
            <h1 className="text-5xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Gaming Hub
            </h1>
          </div>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
            Experience the future of gaming on Gravity Network. Play, earn, and own your in-game assets as NFTs.
          </p>
          <div className="flex gap-4 justify-center">
            <Badge variant="secondary" className="text-lg py-2 px-4">
              <Trophy className="w-4 h-4 mr-2" />
              Play to Earn
            </Badge>
            <Badge variant="secondary" className="text-lg py-2 px-4">
              <Gamepad2 className="w-4 h-4 mr-2" />
              NFT Powered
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
                      <Button
                        key={genre.id}
                        variant={selectedGenre === genre.id ? "default" : "ghost"}
                        className="w-full justify-start"
                        onClick={() => setSelectedGenre(genre.id)}
                      >
                        <Icon className="w-4 h-4 mr-2" />
                        {genre.name}
                      </Button>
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
                {selectedGenre === "all" ? "All Games" : gameGenres.find(g => g.id === selectedGenre)?.name}
              </h2>
              <p className="text-muted-foreground">
                {filteredGames.length} game{filteredGames.length !== 1 ? "s" : ""} available
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredGames.map((game) => (
                <Card key={game.id} className="group overflow-hidden bg-lumio-surface hover:bg-lumio-surface-hover border-border transition-all duration-300 hover:shadow-lg hover:shadow-primary/20">
                  <div className="relative aspect-video overflow-hidden">
                    <img
                      src={game.image}
                      alt={game.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                    />
                    <Badge className="absolute top-3 right-3 bg-primary">
                      {game.status}
                    </Badge>
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-bold text-lg mb-2 group-hover:text-primary transition-colors">
                      {game.title}
                    </h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      {game.description}
                    </p>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{game.genre.toUpperCase()}</Badge>
                        <span className="text-sm text-muted-foreground">
                          {game.players} players
                        </span>
                      </div>
                      <Button size="sm" className="bg-gradient-to-r from-primary to-accent">
                        Play Now
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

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
