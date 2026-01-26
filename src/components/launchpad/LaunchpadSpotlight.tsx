import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Rocket, 
  Timer, 
  Users, 
  TrendingUp, 
  ArrowRight,
  ExternalLink,
  Flame,
  Shield
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLaunchpadSpotlight, formatTimeRemaining, LaunchpadProject } from "@/hooks/useLaunchpadProjects";

interface LaunchpadSpotlightProps {
  onViewProject?: (projectId: string) => void;
  onContribute?: () => void;
}

const LaunchpadSpotlight = ({ onViewProject, onContribute }: LaunchpadSpotlightProps) => {
  const { data: project, isLoading } = useLaunchpadSpotlight();
  const [timeRemaining, setTimeRemaining] = useState<string>("");

  // Update countdown every second
  useEffect(() => {
    if (!project?.end_time) return;
    
    const timer = setInterval(() => {
      setTimeRemaining(formatTimeRemaining(project.end_time));
    }, 1000);

    setTimeRemaining(formatTimeRemaining(project.end_time));
    return () => clearInterval(timer);
  }, [project?.end_time]);

  // Loading state with skeleton
  if (isLoading) {
    return (
      <Card className="relative overflow-hidden bg-card/50 backdrop-blur border-border/50">
        <CardContent className="py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-48" />
            <div className="h-4 bg-muted rounded w-full max-w-md" />
            <div className="h-6 bg-muted rounded w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  // No active project state
  if (!project) {
    return (
      <Card className="relative overflow-hidden bg-card/50 backdrop-blur border-border/50">
        <CardContent className="py-12 relative">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="text-center md:text-left flex-1">
              <Badge variant="outline" className="mb-4 border-primary/30 text-primary">
                <Rocket className="h-3 w-3 mr-1" />
                Spotlight
              </Badge>
              <h3 className="text-2xl font-bold mb-2">No Active Launch</h3>
              <p className="text-muted-foreground max-w-lg">
                Be the first to launch your project on LUMIO Launchpad. 
                Secure escrow, transparent fees, and built-in reputation system.
              </p>
            </div>
            <Button 
              size="lg" 
              className="bg-primary hover:bg-primary/90 transition-all duration-300"
            >
              <Rocket className="mr-2 h-5 w-5" />
              Launch Your Project
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const progressPercent = project.progress_percent || 0;
  const isCritical = timeRemaining.includes("m") && !timeRemaining.includes("h");

  return (
    <Card className="relative overflow-hidden bg-card/50 backdrop-blur border-primary/20 group hover:border-primary/40 transition-all duration-300">
      <CardContent className="py-6 relative">
        <div className="flex flex-col lg:flex-row items-start gap-6">
          {/* Project Logo & Info */}
          <div className="flex items-start gap-4 flex-1">
            {/* Token Logo */}
            <div className="relative">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center text-xl font-bold text-primary border border-primary/20">
                {project.token_logo_url ? (
                  <img 
                    src={project.token_logo_url} 
                    alt={project.token_name}
                    className="h-full w-full rounded-xl object-cover"
                  />
                ) : (
                  project.token_symbol.slice(0, 2)
                )}
              </div>
              {/* Live indicator */}
              <div className="absolute -bottom-1 -right-1 h-4 w-4 bg-green-500 rounded-full border-2 border-background flex items-center justify-center">
                <div className="h-1.5 w-1.5 bg-white rounded-full animate-pulse" />
              </div>
            </div>

            {/* Token Details */}
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <Badge variant="outline" className="border-green-500/30 text-green-500 bg-green-500/10">
                  <span className="h-1.5 w-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
                  LIVE
                </Badge>
                {project.mode === "DEGEN" && (
                  <Badge variant="outline" className="border-primary/30 text-primary bg-primary/10">
                    <Flame className="h-3 w-3 mr-1" />
                    DEGEN
                  </Badge>
                )}
                {project.is_verified && (
                  <Badge variant="outline" className="border-primary/30 text-primary bg-primary/10">
                    <Shield className="h-3 w-3 mr-1" />
                    Verified
                  </Badge>
                )}
                {project.is_featured && (
                  <Badge className="bg-primary text-primary-foreground border-0">
                    Featured
                  </Badge>
                )}
              </div>

              <h3 className="text-xl font-bold mb-1 group-hover:text-primary transition-colors duration-300">
                {project.token_name}
              </h3>
              <p className="text-sm text-muted-foreground mb-2">${project.token_symbol}</p>
              
              {project.token_description && (
                <p className="text-sm text-muted-foreground line-clamp-2 max-w-lg">
                  {project.token_description}
                </p>
              )}
            </div>
          </div>

          {/* Stats & Actions */}
          <div className="w-full lg:w-auto lg:min-w-[300px] space-y-4">
            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-semibold">
                  {project.raised_amount.toLocaleString()} / {project.hard_cap.toLocaleString()} G
                </span>
              </div>
              <Progress 
                value={progressPercent} 
                className="h-2 bg-muted"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Soft Cap: {project.soft_cap.toLocaleString()} G</span>
                <span className="font-medium text-foreground">{progressPercent.toFixed(1)}%</span>
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-muted/30 rounded-lg p-2.5 text-center">
                <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mb-1">
                  <Timer className="h-3 w-3" />
                  Ends In
                </div>
                <p className={cn(
                  "font-bold text-sm",
                  isCritical && "text-destructive animate-pulse"
                )}>
                  {timeRemaining}
                </p>
              </div>
              <div className="bg-muted/30 rounded-lg p-2.5 text-center">
                <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mb-1">
                  <Users className="h-3 w-3" />
                  Participants
                </div>
                <p className="font-bold text-sm">{project.participants_count}</p>
              </div>
              <div className="bg-muted/30 rounded-lg p-2.5 text-center">
                <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mb-1">
                  <TrendingUp className="h-3 w-3" />
                  Reputation
                </div>
                <p className={cn(
                  "font-bold text-sm",
                  project.reputation_score >= 80 && "text-green-500",
                  project.reputation_score >= 60 && project.reputation_score < 80 && "text-yellow-500",
                  project.reputation_score < 60 && "text-primary"
                )}>
                  {project.reputation_score}/100
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
              <Button 
                size="default" 
                className="flex-1 bg-primary hover:bg-primary/90 transition-all duration-300 group/btn"
                onClick={onContribute}
              >
                Contribute Now
                <ArrowRight className="ml-2 h-4 w-4 group-hover/btn:translate-x-1 transition-transform" />
              </Button>
              <Button 
                size="default" 
                variant="outline"
                onClick={() => onViewProject?.(project.id)}
                className="border-primary/30 hover:bg-primary/10 transition-all duration-300"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default LaunchpadSpotlight;
