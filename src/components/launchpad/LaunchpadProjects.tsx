import { useState, useEffect, useMemo } from "react";
import { getChainMetaForFactory } from "@/lib/launchpadCurrency";
import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAccount } from "wagmi";
import { cn } from "@/lib/utils";
import { 
  Search, 
  Rocket, 
  Users, 
  Timer, 
  Flame, 
  ArrowUpRight, 
  ExternalLink,
  TrendingUp,
  CheckCircle2,
  Clock
} from "lucide-react";
import { 
  useLaunchpadProjects, 
  useLaunchpadStats,
  formatTimeRemaining,
  LaunchpadProject,
  LaunchMode,
  LaunchStatus
} from "@/hooks/useLaunchpadProjects";

interface LaunchpadProjectsProps {
  searchQuery?: string;
}

const LaunchpadProjects = ({ searchQuery: externalSearchQuery }: LaunchpadProjectsProps) => {
  const { address } = useAccount();
  const [internalSearchQuery, setInternalSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<LaunchStatus | "all">("all");
  const [currentTime, setCurrentTime] = useState(Date.now());
  
  // Use external search query if provided, otherwise use internal
  const searchQuery = externalSearchQuery !== undefined ? externalSearchQuery : internalSearchQuery;

  // Fetch projects from database with real-time updates
  const { data: projects = [], isLoading, error } = useLaunchpadProjects({
    status: statusFilter,
    enabled: true,
  });

  // Fetch global stats
  const { data: stats } = useLaunchpadStats();

  // Update time every second for countdown displays
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Filter projects by search query
  const filteredProjects = projects.filter(project => {
    const matchesSearch = searchQuery === "" || 
      project.token_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.token_symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.token_description?.toLowerCase().includes(searchQuery.toLowerCase());
    
    return matchesSearch;
  });

  const getStatusBadge = (project: LaunchpadProject) => {
    const status = project.status;
    const statusConfig: Record<LaunchStatus, { color: string; label: string; pulse?: boolean }> = {
      live: { color: "bg-green-500/10 text-green-500 border-green-500/20", label: "Live", pulse: true },
      upcoming: { color: "bg-blue-500/10 text-blue-500 border-blue-500/20", label: "Upcoming" },
      ended: { color: "bg-gray-500/10 text-gray-500 border-gray-500/20", label: "Ended" },
      pending: { color: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20", label: "Pending" },
      cancelled: { color: "bg-red-500/10 text-red-500 border-red-500/20", label: "Cancelled" },
      refunding: { color: "bg-orange-500/10 text-orange-500 border-orange-500/20", label: "Refunding" },
    };
    const { color, label: statusLabel, pulse } = statusConfig[status as LaunchStatus] || { color: "bg-gray-500/10 text-gray-500 border-gray-500/20", label: status };
    
    // Show countdown for upcoming projects instead of just "Upcoming"
    const displayLabel = status === "upcoming" && project.start_time
      ? `Starts in ${formatTimeRemaining(project.start_time)}`
      : statusLabel;

    return (
      <Badge variant="outline" className={cn("border transition-all rounded-md text-[10px] px-1.5 py-0.5", color)}>
        {pulse && <span className="h-1.5 w-1.5 rounded-full bg-current mr-1.5 animate-pulse" />}
        {displayLabel}
      </Badge>
    );
  };

  const getModeBadge = (mode: string) => {
    const colors: Record<LaunchMode, string> = {
      PRESALE: "bg-orange-500/10 text-orange-500 border-orange-500/20",
      DEGEN: "bg-orange-500/10 text-orange-500 border-orange-500/20",
      ICO: "bg-orange-500/10 text-orange-500 border-orange-500/20",
      IDO: "bg-orange-500/10 text-orange-500 border-orange-500/20",
      TGE: "bg-orange-500/10 text-orange-500 border-orange-500/20",
      FAIR_LAUNCH: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    };
    return (
      <Badge variant="outline" className={cn("border transition-all rounded-md text-[10px] px-1.5 py-0.5", colors[mode as LaunchMode] || "bg-gray-500/10 text-gray-500 border-gray-500/20")}>
        {mode === "DEGEN" && <Flame className="h-3 w-3 mr-1" />}
        {mode.replace("_", " ")}
      </Badge>
    );
  };

  const getReputationColor = (score: number) => {
    if (score >= 80) return "text-green-500";
    if (score >= 60) return "text-yellow-500";
    if (score >= 40) return "text-orange-500";
    return "text-red-500";
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="h-10 bg-muted rounded animate-pulse flex-1" />
          <div className="h-10 bg-muted rounded animate-pulse w-64" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i}>
              <CardContent className="pt-4">
                <div className="h-8 bg-muted rounded animate-pulse mb-2" />
                <div className="h-4 bg-muted rounded animate-pulse w-20" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map(i => (
            <Card key={i} className="animate-pulse">
              <CardHeader>
                <div className="h-12 w-12 rounded-full bg-muted" />
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="h-4 bg-muted rounded" />
                <div className="h-4 bg-muted rounded w-3/4" />
                <div className="h-6 bg-muted rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Only show internal search if no external query is provided */}
        {externalSearchQuery === undefined && (
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search projects..."
              value={internalSearchQuery}
              onChange={(e) => setInternalSearchQuery(e.target.value)}
              className="pl-9 transition-all focus:ring-2 focus:ring-primary/20"
            />
          </div>
        )}
        <div className={cn("flex gap-2", externalSearchQuery !== undefined && "flex-1")}>
          <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
            <TabsList className="bg-muted/50">
              <TabsTrigger value="all" className="data-[state=active]:bg-background">All</TabsTrigger>
              <TabsTrigger value="live" className="data-[state=active]:bg-background">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
                Live
              </TabsTrigger>
              <TabsTrigger value="upcoming" className="data-[state=active]:bg-background">Upcoming</TabsTrigger>
              <TabsTrigger value="ended" className="data-[state=active]:bg-background">Ended</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-1">
              <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-2xl font-bold">{stats?.liveProjects || 0}</span>
            </div>
            <p className="text-sm text-muted-foreground">Live Projects</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-primary">
              {(stats?.totalRaised || 0).toLocaleString(undefined, { maximumFractionDigits: 1 })} G
            </div>
            <p className="text-sm text-muted-foreground">Total Raised</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">
              {(stats?.totalParticipants || 0).toLocaleString()}
            </div>
            <p className="text-sm text-muted-foreground">Participants</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-blue-500" />
              <span className="text-2xl font-bold">{stats?.upcomingProjects || 0}</span>
            </div>
            <p className="text-sm text-muted-foreground">Upcoming</p>
          </CardContent>
        </Card>
      </div>

      {/* Projects Grid */}
      {filteredProjects.length === 0 ? (
        <Card className="border-dashed border-2">
          <CardContent className="py-16 text-center">
            <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Rocket className="h-8 w-8 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">No Projects Found</h3>
            <p className="text-muted-foreground max-w-sm mx-auto">
              {searchQuery
                ? "Try adjusting your search or filters"
                : "Be the first to launch a project on LUMIO Launchpad!"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project) => (
            <Card 
              key={project.id} 
              className="overflow-hidden hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 group"
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center text-lg font-bold text-white shadow-lg shadow-primary/25 group-hover:shadow-primary/40 transition-shadow">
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
                    <div>
                      <CardTitle className="text-lg group-hover:text-primary transition-colors">
                        {project.token_name}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-2">
                        ${project.token_symbol}
                        {project.is_verified && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-blue-500 fill-blue-500/20" />
                        )}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {(() => {
                      const meta = getChainMetaForFactory((project as any).factory_address);
                      return (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 gap-1 border-border/50">
                          <img src={meta.logo} alt={meta.name} className="w-3 h-3 rounded-full" />
                          {meta.name}
                        </Badge>
                      );
                    })()}
                    {getStatusBadge(project)}
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4">
                {project.token_description && (
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {project.token_description}
                  </p>
                )}

                {/* Progress */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground flex items-center gap-1">
                      Progress
                      {(() => {
                        const updatedAt = project.updated_at ? new Date(project.updated_at).getTime() : 0;
                        const twoDaysAgo = Date.now() - 2 * 24 * 60 * 60 * 1000;
                        if (project.status === "refunding" || project.status === "cancelled") {
                          return <TrendingUp className="h-3 w-3 text-red-500 rotate-180" />;
                        }
                        if (project.raised_amount > 0 && updatedAt > twoDaysAgo) {
                          return <TrendingUp className="h-3 w-3 text-green-500" />;
                        }
                        return <span className="text-muted-foreground">—</span>;
                      })()}
                    </span>
                    <span className="font-medium">
                      {project.raised_amount.toLocaleString()} / {project.hard_cap.toLocaleString()} {getChainMetaForFactory((project as any).factory_address).currency}
                    </span>
                  </div>
                  <div className="relative">
                    <Progress value={project.progress_percent || 0} className="h-2" />
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Soft Cap: {project.soft_cap.toLocaleString()} {getChainMetaForFactory((project as any).factory_address).currency}</span>
                    <span className="font-medium text-foreground">
                      {(project.progress_percent || 0).toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="bg-muted/50 rounded-lg p-2.5 backdrop-blur-sm">
                    <p className="text-muted-foreground text-xs">Price</p>
                    <p className="font-medium">{project.token_price} {getChainMetaForFactory((project as any).factory_address).currency}</p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-2.5 backdrop-blur-sm">
                    <p className="text-muted-foreground text-xs">Participants</p>
                    <p className="font-medium flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {project.participants_count}
                    </p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-2.5 backdrop-blur-sm">
                    <p className="text-muted-foreground text-xs">
                      {project.status === "upcoming" ? "Starts In" : "Time Left"}
                    </p>
                    <p className={cn(
                      "font-medium flex items-center gap-1",
                      project.status === "live" && formatTimeRemaining(project.end_time).includes("m") && "text-red-500"
                    )}>
                      <Timer className="h-3 w-3" />
                      {project.status === "upcoming" 
                        ? formatTimeRemaining(project.start_time)
                        : formatTimeRemaining(project.end_time)
                      }
                    </p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-2.5 backdrop-blur-sm">
                    <p className="text-muted-foreground text-xs">Reputation</p>
                    <p className={cn(
                      "font-medium flex items-center gap-1",
                      getReputationColor(project.reputation_score)
                    )}>
                      <TrendingUp className="h-3 w-3" />
                      {project.reputation_score}/100
                    </p>
                  </div>
                </div>

                {/* Features */}
                <div className="flex gap-2 flex-wrap">
                  <Badge variant="secondary" className="text-xs">
                    {project.mode === "DEGEN" && <Flame className="h-3 w-3 mr-0.5" />}
                    {project.mode.replace("_", " ")}
                  </Badge>
                  {project.is_verified && (
                    <Badge variant="secondary" className="text-xs">Verified</Badge>
                  )}
                  {project.vesting_enabled && (
                    <Badge variant="secondary" className="text-xs">Vesting</Badge>
                  )}
                  {project.whitelist_enabled && (
                    <Badge variant="secondary" className="text-xs">Whitelist</Badge>
                  )}
                  {project.listing_price && (
                    <Badge variant="secondary" className="text-xs">Auto-List</Badge>
                  )}
                  {project.is_featured && (
                    <Badge className="text-xs bg-gradient-to-r from-yellow-500 to-orange-500 border-0">
                      Featured
                    </Badge>
                  )}
                </div>
              </CardContent>

              <CardFooter className="flex gap-2">
                {project.status === "live" && (
                  <Button asChild className="flex-1 bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 transition-all group/btn">
                    <Link to={`/launchpad/project/${project.id}`}>
                      Contribute
                      <ArrowUpRight className="ml-1 h-4 w-4 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" />
                    </Link>
                  </Button>
                )}
                {project.status === "upcoming" && (
                  <Button asChild variant="outline" className="flex-1 hover:bg-primary/10 transition-all">
                    <Link to={`/launchpad/project/${project.id}`}>
                      View Details
                      <ExternalLink className="ml-1 h-4 w-4" />
                    </Link>
                  </Button>
                )}
                {project.status === "ended" && (
                  <Button asChild variant="secondary" className="flex-1">
                    <Link to={`/launchpad/project/${project.id}`}>
                      View Project
                    </Link>
                  </Button>
                )}
                {(project.status === "failed" || project.status === "refunding" || project.status === "cancelled") && (
                  <Button asChild variant="outline" className="flex-1">
                    <Link to={`/launchpad/project/${project.id}`}>
                      {project.status === "failed" || project.status === "refunding" ? "Claim Refund" : "View Project"}
                    </Link>
                  </Button>
                )}
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* No Wallet Connected Alert */}
      {!address && (
        <Alert className="border-primary/20 bg-primary/5">
          <Users className="h-4 w-4 text-primary" />
          <AlertDescription>
            Connect your wallet to contribute to projects and track your investments.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
};

export default LaunchpadProjects;
