import { Calendar, Users, Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

interface ProjectCardProps {
  image: string;
  title: string;
  description: string;
  mintDate: string;
  totalSupply: number;
  followers: number;
  isLive?: boolean;
  className?: string;
  contractAddress?: string;
}

export function ProjectCard({
  image,
  title,
  description,
  mintDate,
  totalSupply,
  followers,
  isLive = false,
  className,
  contractAddress,
}: ProjectCardProps) {
  const navigate = useNavigate();

  const handleMintClick = () => {
    if (isLive && contractAddress) {
      navigate(`/live/${contractAddress}`);
    }
  };

  return (
    <Card
      className={`group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-lumio-secondary/20 ${className}`}
    >
      <div className="relative aspect-[16/9] overflow-hidden">
        <img
          src={image}
          alt={title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        {isLive && (
          <Badge className="absolute top-3 left-3 bg-destructive hover:bg-destructive">
            <Zap className="w-3 h-3 mr-1" />
            Live
          </Badge>
        )}
      </div>
      <CardContent className="p-6">
        <h3 className="font-bold text-xl mb-2 text-foreground group-hover:text-lumio-secondary transition-colors">
          {title}
        </h3>

        {/* Dropdown description */}
        <details className="mb-4">
          <summary className="cursor-pointer text-lumio-primary text-sm hover:underline">View Description</summary>
          <p className="text-muted-foreground text-sm mt-2">{description}</p>
        </details>

        <div className="flex items-center gap-4 mb-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Calendar className="w-4 h-4" />
            {mintDate}
          </div>
          <div className="flex items-center gap-1">
            <Users className="w-4 h-4" />
            {followers.toLocaleString()}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Total Supply</p>
            <p className="font-semibold text-lumio-accent">{totalSupply.toLocaleString()}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="border-lumio-primary text-lumio-primary hover:bg-lumio-primary hover:text-background"
            onClick={handleMintClick}
            disabled={isLive && !contractAddress}
          >
            {isLive ? "Mint Now" : "Notify Me"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
