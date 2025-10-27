import React, { useState } from "react";
import { Calendar, Users, Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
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

  // State for the notification button
  const [isNotified, setIsNotified] = useState(false);
  const [followerCount, setFollowerCount] = useState(followers);

  const handleMintClick = () => {
    if (isLive && contractAddress) {
      navigate(`/live/${contractAddress}`);
    }
  };

  // Handler for the "Notify Me" button
  const handleNotifyClick = () => {
    if (!isNotified) {
      setFollowerCount(followerCount + 1);
      setIsNotified(true);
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

        {/* ✅ Description is now an Accordion */}
        <Accordion type="single" collapsible className="w-full mb-4">
          <AccordionItem value="item-1" className="border-b-0">
            <AccordionTrigger className="p-0 text-sm hover:no-underline text-muted-foreground justify-start gap-1">
              Show Description
            </AccordionTrigger>
            <AccordionContent className="pt-2 text-sm text-muted-foreground">{description}</AccordionContent>
          </AccordionItem>
        </Accordion>

        <div className="flex items-center gap-4 mb-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Calendar className="w-4 h-4" />
            {mintDate}
          </div>
          <div className="flex items-center gap-1">
            <Users className="w-4 h-4" />
            {/* ✅ Follower count now uses state */}
            {followerCount.toLocaleString()}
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
            // ✅ onClick and disabled state are now dynamic
            onClick={isLive ? handleMintClick : handleNotifyClick}
            disabled={(isLive && !contractAddress) || isNotified}
          >
            {isLive ? "Mint Now" : "Notify Me"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
