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
      <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-primary/5 via-background to-purple-500/5">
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
      <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-primary/5 via-background to-purple-500/5">
        <div className="absolute inset-0 bg-grid-white/5 [mask-image:linear-gradient(to_right,white,transparent)]" />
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
              className="bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 transition-all duration-300"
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
    <Card className="relative overflow-hidden border-primary/30 bg-gradient-to-br from-primary/10 via-background to-purple-500/10 group hover:border-primary/50 transition-all duration-500">
      {/* Animated background gradient */}
      <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-purple-500/5 animate-pulse" />
      <div className="absolute inset-0 bg-grid-white/5 [mask-image:linear-gradient(to_right,white,transparent)]" />
      
      {/* Featured badge glow */}
      {project.is_featured && (
        <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-yellow-500/20 to-transparent" />
      )}

      <CardContent className="py-8 relative">
        <div className="flex flex-col lg:flex-row items-start gap-8">
          {/* Project Logo & Info */}
          <div className="flex items-start gap-4 flex-1">
            {/* Token Logo */}
            <div className="relative">
              <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center text-2xl font-bold text-white shadow-lg shadow-primary/25 group-hover:shadow-primary/40 transition-shadow duration-300">
                {project.token_logo_url ? (
                  <img 
                    src={project.token_logo_url} 
                    alt={project.token_name}
                    className="h-full w-full rounded-2xl object-cover"
                  />
                ) : (
                  project.token_symbol.slice(0, 2)
                )}
              </div>
              {/* Live indicator */}
              <div className="absolute -bottom-1 -right-1 h-5 w-5 bg-green-500 rounded-full border-2 border-background flex items-center justify-center">
                <div className="h-2 w-2 bg-white rounded-full animate-pulse" />
              </div>
            </div>

            {/* Token Details */}
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="outline" className="border-green-500/30 text-green-500 bg-green-500/10">
                  <span className="h-1.5 w-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
                  LIVE
                </Badge>
                {project.mode === "DEGEN" && (
                  <Badge variant="outline" className="border-orange-500/30 text-orange-500 bg-orange-500/10">
                    <Flame className="h-3 w-3 mr-1" />
                    DEGEN
                  </Badge>
                )}
                {project.is_verified && (
                  <Badge variant="outline" className="border-blue-500/30 text-blue-500 bg-blue-500/10">
                    <Shield className="h-3 w-3 mr-1" />
                    Verified
                  </Badge>
                )}
                {project.is_featured && (
                  <Badge className="bg-gradient-to-r from-yellow-500 to-orange-500 text-white border-0">
                    Featured
                  </Badge>
                )}
              </div>

              <h3 className="text-2xl font-bold mb-1 group-hover:text-primary transition-colors duration-300">
                {project.token_name}
              </h3>
              <p className="text-lg text-muted-foreground mb-3">${project.token_symbol}</p>
              
              {project.token_description && (
                <p className="text-sm text-muted-foreground line-clamp-2 max-w-lg">
                  {project.token_description}
                </p>
              )}
            </div>
          </div>

          {/* Stats & Actions */}
          <div className="w-full lg:w-auto lg:min-w-[320px] space-y-4">
            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-semibold">
                  {project.raised_amount.toLocaleString()} / {project.hard_cap.toLocaleString()} G
                </span>
              </div>
              <div className="relative">
                <Progress 
                  value={progressPercent} 
                  className="h-3 bg-muted"
                />
                <div 
                  className="absolute inset-0 bg-gradient-to-r from-primary/50 to-purple-500/50 rounded-full opacity-50 blur-sm"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Soft Cap: {project.soft_cap.toLocaleString()} G</span>
                <span className="font-medium text-foreground">{progressPercent.toFixed(1)}%</span>
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-muted/50 rounded-lg p-3 text-center backdrop-blur-sm">
                <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mb-1">
                  <Timer className="h-3 w-3" />
                  Ends In
                </div>
                <p className={cn(
                  "font-bold text-sm",
                  isCritical && "text-red-500 animate-pulse"
                )}>
                  {timeRemaining}
                </p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center backdrop-blur-sm">
                <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mb-1">
                  <Users className="h-3 w-3" />
                  Participants
                </div>
                <p className="font-bold text-sm">{project.participants_count}</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center backdrop-blur-sm">
                <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mb-1">
                  <TrendingUp className="h-3 w-3" />
                  Reputation
                </div>
                <p className={cn(
                  "font-bold text-sm",
                  project.reputation_score >= 80 && "text-green-500",
                  project.reputation_score >= 60 && project.reputation_score < 80 && "text-yellow-500",
                  project.reputation_score < 60 && "text-orange-500"
                )}>
                  {project.reputation_score}/100
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <Button 
                size="lg" 
                className="flex-1 bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all duration-300 group/btn"
                onClick={onContribute}
              >
                Contribute Now
                <ArrowRight className="ml-2 h-4 w-4 group-hover/btn:translate-x-1 transition-transform" />
              </Button>
              <Button 
                size="lg" 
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
