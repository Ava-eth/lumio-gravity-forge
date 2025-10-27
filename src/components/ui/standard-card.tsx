import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Heart, Eye, ShoppingCart } from "lucide-react";
import { ReactNode } from "react";

interface StandardCardProps {
  image: string;
  title: string;
  subtitle?: string;
  description?: string;
  badge?: {
    text: string;
    icon?: ReactNode;
    variant?: "default" | "secondary" | "destructive" | "outline";
    className?: string;
  };
  stats?: {
    likes?: number;
    views?: number;
    followers?: number;
  };
  price?: {
    amount: string | number;
    currency?: string;
    label?: string;
  };
  actions?: {
    primary?: {
      label: string;
      onClick: () => void;
      disabled?: boolean;
      icon?: ReactNode;
      variant?: "default" | "outline" | "ghost";
    };
    secondary?: {
      label: string;
      onClick: () => void;
      disabled?: boolean;
      icon?: ReactNode;
    };
  };
  onClick?: () => void;
  className?: string;
  hoverEffect?: boolean;
  aspectRatio?: "square" | "video" | "portrait";
}

export function StandardCard({
  image,
  title,
  subtitle,
  description,
  badge,
  stats,
  price,
  actions,
  onClick,
  className = "",
  hoverEffect = true,
  aspectRatio = "square",
}: StandardCardProps) {
  const aspectRatioClass = {
    square: "aspect-square",
    video: "aspect-[16/9]",
    portrait: "aspect-[3/4]",
  }[aspectRatio];

  return (
    <Card
      className={`group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 ${
        hoverEffect ? "hover:shadow-lg hover:shadow-lumio-primary/20" : ""
      } ${className}`}
    >
      {/* Image Container */}
      <div
        className={`relative ${aspectRatioClass} overflow-hidden ${onClick ? "cursor-pointer" : ""}`}
        onClick={onClick}
      >
        <img
          src={image}
          alt={title}
          className={`w-full h-full object-cover transition-transform duration-300 ${
            hoverEffect ? "group-hover:scale-110" : ""
          }`}
        />

        {/* Badge Overlay */}
        {badge && (
          <div className="absolute top-3 left-3">
            <Badge variant={badge.variant || "default"} className={badge.className}>
              {badge.icon && <span className="mr-1">{badge.icon}</span>}
              {badge.text}
            </Badge>
          </div>
        )}

        {/* Hover Overlay */}
        {hoverEffect && (
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            <div className="absolute inset-0 p-4 flex flex-col justify-end">
              {/* Title & Subtitle on Hover */}
              <h3 className="font-semibold text-lg mb-1 text-white truncate">{title}</h3>
              {subtitle && <p className="text-white/80 text-sm mb-3 truncate">{subtitle}</p>}

              {/* Stats Row */}
              {stats && (
                <div className="flex items-center gap-2 mb-3">
                  {stats.likes !== undefined && (
                    <div className="flex items-center gap-1 px-2 py-1 bg-white/10 backdrop-blur-sm rounded-full">
                      <Heart className="w-4 h-4 text-white" />
                      <span className="text-white text-xs">{stats.likes}</span>
                    </div>
                  )}
                  {stats.views !== undefined && (
                    <div className="flex items-center gap-1 px-2 py-1 bg-white/10 backdrop-blur-sm rounded-full">
                      <Eye className="w-4 h-4 text-white" />
                      <span className="text-white text-xs">{stats.views}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Price on Hover */}
              {price && (
                <div className="text-right mb-3">
                  {price.label && <p className="text-xs text-white/60">{price.label}</p>}
                  <p className="font-bold text-white">
                    {price.amount} {price.currency || "G"}
                  </p>
                </div>
              )}

              {/* Actions on Hover */}
              {actions?.primary && (
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    actions.primary!.onClick();
                  }}
                  disabled={actions.primary.disabled}
                  variant={actions.primary.variant || "default"}
                  className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90"
                  size="sm"
                >
                  {actions.primary.icon && <span className="mr-2">{actions.primary.icon}</span>}
                  {actions.primary.label}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Card Content (Always Visible) */}
      <CardContent className="p-4 space-y-3">
        <div>
          <h3
            className={`font-semibold text-lg text-foreground group-hover:text-lumio-primary transition-colors truncate ${
              onClick ? "cursor-pointer" : ""
            }`}
            onClick={onClick}
          >
            {title}
          </h3>
          {subtitle && <p className="text-muted-foreground text-sm truncate">{subtitle}</p>}
          {description && <p className="text-muted-foreground text-xs mt-1 line-clamp-2">{description}</p>}
        </div>

        {/* Stats in Content */}
        {stats && !hoverEffect && (
          <div className="flex items-center gap-3 text-sm">
            {stats.likes !== undefined && (
              <div className="flex items-center gap-1 text-muted-foreground">
                <Heart className="w-4 h-4" />
                <span>{stats.likes}</span>
              </div>
            )}
            {stats.views !== undefined && (
              <div className="flex items-center gap-1 text-muted-foreground">
                <Eye className="w-4 h-4" />
                <span>{stats.views}</span>
              </div>
            )}
            {stats.followers !== undefined && (
              <div className="flex items-center gap-1 text-muted-foreground">
                <span>{stats.followers.toLocaleString()} followers</span>
              </div>
            )}
          </div>
        )}

        {/* Price in Content */}
        {price && !hoverEffect && (
          <div>
            {price.label && <p className="text-xs text-muted-foreground">{price.label}</p>}
            <p className="font-semibold text-lumio-accent">
              {price.amount} {price.currency || "G"}
            </p>
          </div>
        )}

        {/* Actions in Content */}
        {actions && !hoverEffect && (
          <div className="flex items-center gap-2">
            {actions.primary && (
              <Button
                onClick={actions.primary.onClick}
                disabled={actions.primary.disabled}
                variant={actions.primary.variant || "default"}
                size="sm"
                className="flex-1"
              >
                {actions.primary.icon && <span className="mr-2">{actions.primary.icon}</span>}
                {actions.primary.label}
              </Button>
            )}
            {actions.secondary && (
              <Button
                onClick={actions.secondary.onClick}
                disabled={actions.secondary.disabled}
                variant="outline"
                size="sm"
                className="flex-1"
              >
                {actions.secondary.icon && <span className="mr-2">{actions.secondary.icon}</span>}
                {actions.secondary.label}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
