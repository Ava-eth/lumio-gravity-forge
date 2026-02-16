import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Timer, 
  Users, 
  TrendingUp, 
  ArrowRight,
  Flame,
  Shield,
  Rocket
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLaunchpadSpotlight, formatTimeRemaining } from "@/hooks/useLaunchpadProjects";

interface LaunchpadSpotlightProps {
  onViewProject?: (projectId: string) => void;
  onContribute?: () => void;
}

const LaunchpadSpotlight = ({ onViewProject, onContribute }: LaunchpadSpotlightProps) => {
  const { data: project, isLoading } = useLaunchpadSpotlight();
  const [timeRemaining, setTimeRemaining] = useState<string>("");

  useEffect(() => {
    if (!project?.end_time) return;
    
    const timer = setInterval(() => {
      setTimeRemaining(formatTimeRemaining(project.end_time));
    }, 1000);

    setTimeRemaining(formatTimeRemaining(project.end_time));
    return () => clearInterval(timer);
  }, [project?.end_time]);

  if (isLoading) {
    return (
      <Card className="bg-card/50 backdrop-blur border-border/50">
        <CardContent className="py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-6 bg-muted rounded w-48" />
            <div className="h-4 bg-muted rounded w-full max-w-md" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!project) {
    return (
      <Card className="bg-card/50 backdrop-blur border-border/50">
        <CardContent className="py-10">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <h3 className="text-xl font-bold mb-2">No Active Launch</h3>
              <p className="text-muted-foreground">
                Be the first to launch your project on LUMIO Launchpad.
              </p>
            </div>
            <Button className="bg-primary hover:bg-primary/90">
              <Rocket className="mr-2 h-4 w-4" />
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
    <Card className="bg-card/50 backdrop-blur border-border/50 overflow-hidden">
      <CardContent className="p-0">
        <div className="flex flex-col lg:flex-row">
          {/* Left - Project Info */}
          <div className="flex-1 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center text-lg font-bold text-primary border border-primary/20">
                {project.token_logo_url ? (
                  <img 
                    src={project.token_logo_url} 
                    alt={project.token_name}
                    className="h-full w-full rounded-lg object-cover"
                  />
                ) : (
                  project.token_symbol.slice(0, 2)
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold">{project.token_name}</h3>
                  <Badge variant="outline" className="border-green-500/30 text-green-500 text-xs rounded-md">
                    LIVE
                  </Badge>
                  {project.mode === "DEGEN" && (
                    <Badge variant="outline" className="border-primary/30 text-primary text-xs rounded-md">
                      <Flame className="h-3 w-3 mr-1" />
                      DEGEN
                    </Badge>
                  )}
                  {project.is_verified && (
                    <Badge variant="outline" className="border-primary/30 text-primary text-xs rounded-md">
                      <Shield className="h-3 w-3 mr-1" />
                      Verified
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">${project.token_symbol}</p>
              </div>
            </div>
            
            {project.token_description && (
              <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                {project.token_description}
              </p>
            )}

            <div className="flex items-center gap-6 text-sm">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Users className="h-4 w-4" />
                <span>{project.participants_count} participants</span>
              </div>
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <TrendingUp className="h-4 w-4" />
                <span className={cn(
                  project.reputation_score >= 80 && "text-green-500",
                  project.reputation_score >= 60 && project.reputation_score < 80 && "text-yellow-500"
                )}>
                  {project.reputation_score}/100 reputation
                </span>
              </div>
            </div>
          </div>

          {/* Right - Progress & Actions */}
          <div className="lg:w-80 p-6 bg-muted/20 border-t lg:border-t-0 lg:border-l border-border/50">
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-medium">{progressPercent.toFixed(1)}%</span>
                </div>
                <Progress value={progressPercent} className="h-2" />
                <div className="flex justify-between text-xs text-muted-foreground mt-2">
                  <span>{project.raised_amount.toLocaleString()} G</span>
                  <span>{project.hard_cap.toLocaleString()} G</span>
                </div>
              </div>

              <div className="flex items-center justify-between py-3 border-y border-border/50">
                <div className="flex items-center gap-1.5 text-sm">
                  <Timer className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Ends in</span>
                </div>
                <span className={cn(
                  "font-bold",
                  isCritical && "text-destructive animate-pulse"
                )}>
                  {timeRemaining}
                </span>
              </div>

              <Button 
                className="w-full bg-primary hover:bg-primary/90"
                onClick={onContribute}
              >
                Contribute Now
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default LaunchpadSpotlight;
