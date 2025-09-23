import { Heart, Eye } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface NFTCardProps {
  image: string;
  title: string;
  creator: string;
  price: string;
  currency?: string;
  likes?: number;
  views?: number;
  className?: string;
}

export function NFTCard({
  image,
  title,
  creator,
  price,
  currency = "G",
  likes = 0,
  views = 0,
  className,
}: NFTCardProps) {
  return (
    <Card className={`group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-lumio-primary/20 ${className}`}>
      <div className="relative aspect-square overflow-hidden">
        <img
          src={image}
          alt={title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute top-3 right-3 flex gap-2">
          <Badge variant="secondary" className="bg-background/80 backdrop-blur-sm">
            <Eye className="w-3 h-3 mr-1" />
            {views}
          </Badge>
          <Badge variant="secondary" className="bg-background/80 backdrop-blur-sm">
            <Heart className="w-3 h-3 mr-1" />
            {likes}
          </Badge>
        </div>
      </div>
      <CardContent className="p-4">
        <h3 className="font-semibold text-lg mb-1 text-foreground group-hover:text-lumio-primary transition-colors">
          {title}
        </h3>
        <p className="text-muted-foreground text-sm mb-3">by {creator}</p>
        <div className="flex items-center justify-between">
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Current Price</p>
            <p className="font-bold text-lg bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
              {price} {currency}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}