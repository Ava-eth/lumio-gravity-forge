import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useBootcampClasses, useUserProgress, useUserXP, useBootcampActions } from "@/hooks/useBootcamp";
import { useWallet } from "@/hooks/useWallet";
import { GraduationCap, Play, CheckCircle2, Trophy, Star } from "lucide-react";

export function BootcampPage() {
  const { address } = useWallet();
  const { classes, loading: loadingClasses } = useBootcampClasses();
  const { progress, loading: loadingProgress } = useUserProgress(address);
  const { xpData } = useUserXP(address);
  const { completeClass } = useBootcampActions(address);

  const getProgressForClass = (classId: string) => {
    return progress.find((p) => p.class_id === classId);
  };

  const handleCompleteClass = async (classId: string, xpReward: number) => {
    await completeClass(classId, xpReward);
  };

  if (loadingClasses || loadingProgress) {
    return (
      <div className="container mx-auto py-8">
        <p className="text-center">Loading bootcamp...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold flex items-center gap-3">
            <GraduationCap className="h-10 w-10" />
            Lumio Bootcamp
          </h1>
          <p className="mt-2 text-lg text-muted-foreground">
            Learn Web3 development and earn XP
          </p>
        </div>

        {address && xpData && (
          <Card className="w-64">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Your Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-2xl font-bold">{xpData.total_xp} XP</span>
                <Badge variant="secondary">Level {xpData.current_level}</Badge>
              </div>
              <Progress value={(xpData.total_xp % 100)} className="h-2" />
              <p className="text-xs text-muted-foreground">
                {xpData.classes_completed} classes completed
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Classes Grid */}
      {!address ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Trophy className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-semibold mb-2">Connect Your Wallet</h3>
            <p className="text-muted-foreground">
              Connect your wallet to track progress and earn XP
            </p>
          </CardContent>
        </Card>
      ) : classes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <GraduationCap className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-semibold mb-2">No Classes Available</h3>
            <p className="text-muted-foreground">
              Check back soon for new bootcamp classes
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {classes.map((classItem) => {
            const userProgress = getProgressForClass(classItem.id);
            const isCompleted = userProgress?.completed || false;

            return (
              <Card key={classItem.id} className="overflow-hidden">
                {classItem.thumbnail_url && (
                  <div className="aspect-video w-full overflow-hidden bg-muted">
                    <img
                      src={classItem.thumbnail_url}
                      alt={classItem.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="line-clamp-2">{classItem.title}</CardTitle>
                      {classItem.instructor_name && (
                        <CardDescription className="mt-1">
                          by {classItem.instructor_name}
                        </CardDescription>
                      )}
                    </div>
                    {isCompleted && (
                      <CheckCircle2 className="h-5 w-5 text-green-500 flex-shrink-0" />
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {classItem.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {classItem.description}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {classItem.difficulty && (
                      <Badge variant="outline">{classItem.difficulty}</Badge>
                    )}
                    {classItem.category && (
                      <Badge variant="secondary">{classItem.category}</Badge>
                    )}
                    <Badge className="gap-1">
                      <Star className="h-3 w-3" />
                      {classItem.xp_reward} XP
                    </Badge>
                  </div>

                  {userProgress && !isCompleted && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Progress</span>
                        <span className="font-medium">{userProgress.watch_progress}%</span>
                      </div>
                      <Progress value={userProgress.watch_progress} className="h-2" />
                    </div>
                  )}

                  <div className="flex gap-2">
                    <Button
                      className="flex-1"
                      variant={isCompleted ? "secondary" : "default"}
                      asChild
                    >
                      <a
                        href={classItem.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Play className="mr-2 h-4 w-4" />
                        {isCompleted ? "Watch Again" : "Start Class"}
                      </a>
                    </Button>
                    {!isCompleted && (
                      <Button
                        variant="outline"
                        onClick={() => handleCompleteClass(classItem.id, classItem.xp_reward)}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
