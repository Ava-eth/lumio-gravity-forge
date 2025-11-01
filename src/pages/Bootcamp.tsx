import { useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBootcampClasses, useUserProgress, useUserXP, useBootcampActions } from "@/hooks/useBootcamp";
import { useWallet } from "@/hooks/useWallet";
import {
  GraduationCap,
  Trophy,
  Calendar,
  Clock,
  PlayCircle,
  CheckCircle2,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";

interface BootcampClass {
  id: string;
  title: string;
  description: string;
  video_url: string;
  scheduled_date: string;
  instructor_name?: string;
  category?: string;
  difficulty?: string;
  xp_reward: number;
  thumbnail_url?: string;
}

export function BootcampPage() {
  const { address } = useWallet();
  const { classes, loading: loadingClasses } = useBootcampClasses();
  const { progress, loading: loadingProgress } = useUserProgress(address);
  const { xp } = useUserXP(address);
  const { updateProgress } = useBootcampActions(address);
  const [selectedClass, setSelectedClass] = useState<BootcampClass | null>(null);

  const getProgressForClass = (classId: string) => {
    return progress.find((p) => p.class_id === classId);
  };

  const isClassCompleted = (classId: string) => {
    const classProgress = getProgressForClass(classId);
    return classProgress?.completed || false;
  };

  const isClassAvailable = (scheduledDate: string) => {
    return new Date(scheduledDate) <= new Date();
  };

  const handleWatchClass = (classItem: BootcampClass) => {
    setSelectedClass(classItem);
  };

  const handleCompleteClass = async () => {
    if (!selectedClass || !address) return;
    await updateProgress(selectedClass.id, 100, selectedClass.xp_reward);
    setSelectedClass(null);
  };

  const getDifficultyColor = (difficulty?: string) => {
    switch (difficulty?.toLowerCase()) {
      case "beginner":
        return "bg-green-500";
      case "intermediate":
        return "bg-yellow-500";
      case "advanced":
        return "bg-red-500";
      default:
        return "bg-gray-500";
    }
  };

  if (loadingClasses || loadingProgress) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="container mx-auto px-4 py-12 flex-1">
          <div className="text-center">
            <GraduationCap className="w-16 h-16 mx-auto mb-4 animate-pulse text-primary" />
            <p className="text-muted-foreground">Loading Bootcamp...</p>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <div className="min-h-screen bg-gradient-to-b from-background to-accent/5 flex-1">
        <div className="container mx-auto px-4 py-12">
          {/* Header */}
          <div className="mb-12 text-center">
            <div className="flex items-center justify-center gap-3 mb-4">
              <GraduationCap className="w-12 h-12 text-primary" />
              <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                Lumio Bootcamp
              </h1>
            </div>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Learn NFT creation, blockchain development, and digital art. Earn XP and level up your skills!
            </p>
          </div>

          {/* XP Dashboard */}
          {address && xp && (
            <Card className="mb-8 border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-yellow-500" />
                  Your Progress
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  <div className="text-center">
                    <div className="text-3xl font-bold text-primary flex items-center justify-center gap-2">
                      <Sparkles className="w-6 h-6" />
                      {xp.total_xp || 0}
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">Total XP</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-accent">
                      Level {xp.current_level || 1}
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">Current Level</div>
                    <Progress 
                      value={((xp.total_xp || 0) % 100)} 
                      className="mt-2 h-2"
                    />
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-green-500 flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-6 h-6" />
                      {xp.classes_completed || 0}
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">Classes Completed</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-blue-500 flex items-center justify-center gap-2">
                      <TrendingUp className="w-6 h-6" />
                      {classes.length - (xp.classes_completed || 0)}
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">Classes Remaining</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {!address && (
            <Card className="mb-8 border-orange-500/50 bg-orange-500/5">
              <CardContent className="py-6 text-center">
                <Trophy className="w-12 h-12 mx-auto mb-3 text-orange-500" />
                <p className="text-lg font-medium">Connect your wallet to track progress and earn XP!</p>
              </CardContent>
            </Card>
          )}

          {/* Classes Grid */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold flex items-center gap-2">
                <Calendar className="w-6 h-6 text-primary" />
                Scheduled Classes
              </h2>
              <Badge variant="secondary" className="text-sm">
                <Users className="w-4 h-4 mr-1" />
                {classes.length} classes available
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {classes.map((classItem) => {
                const classProgress = getProgressForClass(classItem.id);
                const completed = isClassCompleted(classItem.id);
                const available = isClassAvailable(classItem.scheduled_date);

                return (
                  <Card
                    key={classItem.id}
                    className={`group hover:shadow-xl transition-all duration-300 ${
                      completed ? "border-green-500/50 bg-green-500/5" : 
                      !available ? "opacity-60" : ""
                    }`}
                  >
                    <CardHeader className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <CardTitle className="text-lg line-clamp-2 group-hover:text-primary transition-colors">
                            {classItem.title}
                          </CardTitle>
                          <div className="flex items-center gap-2 mt-2">
                            {classItem.difficulty && (
                              <Badge variant="outline" className={`text-xs ${getDifficultyColor(classItem.difficulty)}/10`}>
                                {classItem.difficulty}
                              </Badge>
                            )}
                            {classItem.category && (
                              <Badge variant="secondary" className="text-xs">
                                {classItem.category}
                              </Badge>
                            )}
                          </div>
                        </div>
                        {completed && (
                          <CheckCircle2 className="w-8 h-8 text-green-500 flex-shrink-0" />
                        )}
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      <CardDescription className="line-clamp-2">
                        {classItem.description}
                      </CardDescription>

                      <div className="space-y-2 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4" />
                          {new Date(classItem.scheduled_date).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4" />
                          {new Date(classItem.scheduled_date).toLocaleTimeString("en-US", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                        {classItem.instructor_name && (
                          <div className="flex items-center gap-2">
                            <GraduationCap className="w-4 h-4" />
                            {classItem.instructor_name}
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-primary font-medium">
                          <Sparkles className="w-4 h-4" />
                          +{classItem.xp_reward} XP
                        </div>
                      </div>

                      {classProgress && !completed && classProgress.watch_progress > 0 && (
                        <div>
                          <div className="text-xs text-muted-foreground mb-1">
                            Progress: {Math.round(classProgress.watch_progress)}%
                          </div>
                          <Progress value={classProgress.watch_progress} className="h-2" />
                        </div>
                      )}

                      <Button
                        className="w-full"
                        disabled={!available || completed}
                        onClick={() => handleWatchClass(classItem)}
                        variant={completed ? "outline" : "default"}
                      >
                        {completed ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 mr-2" />
                            Completed
                          </>
                        ) : !available ? (
                          <>
                            <Clock className="w-4 h-4 mr-2" />
                            Coming Soon
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-4 h-4 mr-2" />
                            {classProgress ? "Continue" : "Watch Class"}
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Video Dialog */}
      {selectedClass && (
        <Dialog open={!!selectedClass} onOpenChange={() => setSelectedClass(null)}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle className="text-2xl">{selectedClass.title}</DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              {/* Video Player */}
              <div className="aspect-video bg-black rounded-lg overflow-hidden">
                <iframe
                  src={selectedClass.video_url.replace("watch?v=", "embed/")}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>

              {/* Class Info */}
              <div className="space-y-2">
                <p className="text-muted-foreground">{selectedClass.description}</p>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  {selectedClass.instructor_name && (
                    <div className="flex items-center gap-1">
                      <GraduationCap className="w-4 h-4" />
                      {selectedClass.instructor_name}
                    </div>
                  )}
                  <div className="flex items-center gap-1 text-primary font-medium">
                    <Sparkles className="w-4 h-4" />
                    Earn +{selectedClass.xp_reward} XP
                  </div>
                </div>
              </div>

              {/* Complete Button */}
              {address && !isClassCompleted(selectedClass.id) && (
                <Button
                  className="w-full"
                  size="lg"
                  onClick={handleCompleteClass}
                >
                  <CheckCircle2 className="w-5 h-5 mr-2" />
                  Mark as Complete & Earn {selectedClass.xp_reward} XP
                </Button>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
      <Footer />
    </div>
  );
}
