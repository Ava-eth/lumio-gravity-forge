import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBootcampClasses, useUserProgress, useUserXP, useBootcampActions } from "@/hooks/useBootcamp";
import { useWallet } from "@/hooks/useWallet";
import BootcampSignupDialog from "@/components/bootcamp/BootcampSignupDialog";
import FloatingVideoButton from "@/components/bootcamp/FloatingVideoButton";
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
  Target,
  Palette,
  Rocket,
  Shield,
  Code,
  Heart,
  Zap,
  Gift,
  Award,
  BookOpen,
  Building,
  Megaphone,
  ChevronLeft,
  ChevronRight,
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
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showSignupDialog, setShowSignupDialog] = useState(false);

  // Carousel slides data
  const carouselSlides = [
    {
      title: "Welcome to Lumio Bootcamp",
      description: "Your gateway to mastering NFT creation and launching successful projects on Gravity Chain",
      icon: Rocket,
      gradient: "from-blue-500 to-purple-500",
    },
    {
      title: "Learn & Build",
      description: "Master NFT collection creation, smart contracts, metadata management, and community building",
      icon: BookOpen,
      gradient: "from-purple-500 to-pink-500",
    },
    {
      title: "Community Support",
      description: "Get guidance on website development, marketing strategies, and Galxe Passport verification",
      icon: Users,
      gradient: "from-pink-500 to-red-500",
    },
    {
      title: "Earn Rewards",
      description: "Complete modules to earn XP, level up, and unlock exclusive rewards and recognition",
      icon: Trophy,
      gradient: "from-red-500 to-orange-500",
    },
  ];

  // Auto-advance carousel
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % carouselSlides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % carouselSlides.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + carouselSlides.length) % carouselSlides.length);
  };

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
          
          {/* Carousel Banner */}
          <div className="relative mb-12 rounded-2xl overflow-hidden">
            <div className="relative h-[400px] md:h-[500px]">
              {carouselSlides.map((slide, index) => {
                const Icon = slide.icon;
                return (
                  <div
                    key={index}
                    className={`absolute inset-0 transition-opacity duration-1000 ${
                      index === currentSlide ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    <div className={`h-full bg-gradient-to-br ${slide.gradient} p-8 md:p-12 flex flex-col items-center justify-center text-white text-center`}>
                      <Icon className="w-20 h-20 md:w-24 md:h-24 mb-6 animate-pulse" />
                      <h2 className="text-3xl md:text-5xl font-bold mb-4">{slide.title}</h2>
                      <p className="text-lg md:text-xl max-w-3xl opacity-90">{slide.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Navigation Buttons */}
            <button
              onClick={prevSlide}
              className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full transition-all"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              onClick={nextSlide}
              className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full transition-all"
            >
              <ChevronRight className="w-6 h-6" />
            </button>

            {/* Dots Indicator */}
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2">
              {carouselSlides.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentSlide(index)}
                  className={`w-3 h-3 rounded-full transition-all ${
                    index === currentSlide ? "bg-white w-8" : "bg-white/50"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Signup Call-to-Action Banner */}
          <Card className="mb-12 border-primary/30 bg-gradient-to-r from-primary/10 via-purple-500/10 to-pink-500/10">
            <CardContent className="py-8">
              <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="text-center md:text-left flex-1">
                  <h3 className="text-2xl font-bold mb-2 flex items-center gap-2 justify-center md:justify-start">
                    <Users className="w-6 h-6 text-primary" />
                    Join the Bootcamp!
                  </h3>
                  <p className="text-muted-foreground">
                    Sign up now to track your progress and connect with other creators building on Gravity Chain
                  </p>
                </div>
                <Button 
                  size="lg" 
                  onClick={() => setShowSignupDialog(true)}
                  className="bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90"
                >
                  <Sparkles className="w-5 h-5 mr-2" />
                  Sign Up for Free
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Bootcamp Overview */}
          <Card className="mb-12 border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5">
            <CardHeader>
              <CardTitle className="text-3xl flex items-center gap-3">
                <Target className="w-8 h-8 text-primary" />
                Bootcamp Overview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-lg text-muted-foreground">
                The Lumio Bootcamp is designed to empower creators and NFT projects to successfully launch and grow 
                on the Gravity Chain ecosystem. Whether you're a first-time creator or an experienced developer, 
                our comprehensive curriculum will guide you through every step of building a thriving NFT community.
              </p>
              <div className="grid md:grid-cols-3 gap-4 mt-6">
                <div className="flex items-start gap-3 p-4 rounded-lg bg-background/50">
                  <Rocket className="w-6 h-6 text-blue-500 flex-shrink-0 mt-1" />
                  <div>
                    <h4 className="font-semibold mb-1">Launch Projects</h4>
                    <p className="text-sm text-muted-foreground">Deploy your NFT collections on Gravity Chain</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-4 rounded-lg bg-background/50">
                  <Users className="w-6 h-6 text-green-500 flex-shrink-0 mt-1" />
                  <div>
                    <h4 className="font-semibold mb-1">Build Community</h4>
                    <p className="text-sm text-muted-foreground">Engage and grow your collector base</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-4 rounded-lg bg-background/50">
                  <Trophy className="w-6 h-6 text-yellow-500 flex-shrink-0 mt-1" />
                  <div>
                    <h4 className="font-semibold mb-1">Earn Rewards</h4>
                    <p className="text-sm text-muted-foreground">Get recognized and rewarded for progress</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Learning Modules */}
          <Card className="mb-12">
            <CardHeader>
              <CardTitle className="text-3xl flex items-center gap-3">
                <BookOpen className="w-8 h-8 text-primary" />
                Learning Modules
              </CardTitle>
              <CardDescription className="text-base">
                Master essential skills through our structured curriculum
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="flex items-start gap-4 p-4 rounded-lg border border-border hover:border-primary/50 transition-colors">
                    <div className="bg-blue-500/10 p-3 rounded-lg">
                      <Code className="w-6 h-6 text-blue-500" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-lg mb-2">NFT Collection Creation</h4>
                      <p className="text-sm text-muted-foreground mb-2">
                        Learn to deploy ERC-721 collections, configure minting parameters, and manage supply limits
                      </p>
                      <Badge variant="secondary" className="text-xs">Beginner</Badge>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-lg border border-border hover:border-primary/50 transition-colors">
                    <div className="bg-purple-500/10 p-3 rounded-lg">
                      <Palette className="w-6 h-6 text-purple-500" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-lg mb-2">Metadata Management</h4>
                      <p className="text-sm text-muted-foreground mb-2">
                        Master IPFS storage, metadata standards, and image optimization for your NFTs
                      </p>
                      <Badge variant="secondary" className="text-xs">Intermediate</Badge>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-lg border border-border hover:border-primary/50 transition-colors">
                    <div className="bg-green-500/10 p-3 rounded-lg">
                      <Shield className="w-6 h-6 text-green-500" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-lg mb-2">Galxe Passport Verification</h4>
                      <p className="text-sm text-muted-foreground mb-2">
                        Integrate Galxe Passport for sybil resistance and exclusive holder benefits
                      </p>
                      <Badge variant="secondary" className="text-xs">Advanced</Badge>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-lg border border-border hover:border-primary/50 transition-colors">
                    <div className="bg-orange-500/10 p-3 rounded-lg">
                      <Zap className="w-6 h-6 text-orange-500" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-lg mb-2">Smart Contract Development</h4>
                      <p className="text-sm text-muted-foreground mb-2">
                        Build custom NFT contracts with advanced features like staking, airdrops, and utilities
                      </p>
                      <Badge variant="secondary" className="text-xs">Advanced</Badge>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-start gap-4 p-4 rounded-lg border border-border hover:border-primary/50 transition-colors">
                    <div className="bg-pink-500/10 p-3 rounded-lg">
                      <Heart className="w-6 h-6 text-pink-500" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-lg mb-2">Community Building</h4>
                      <p className="text-sm text-muted-foreground mb-2">
                        Strategies for growing Discord, Twitter, and engaging your collector community
                      </p>
                      <Badge variant="secondary" className="text-xs">Beginner</Badge>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-lg border border-border hover:border-primary/50 transition-colors">
                    <div className="bg-yellow-500/10 p-3 rounded-lg">
                      <Building className="w-6 h-6 text-yellow-500" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-lg mb-2">Website Development</h4>
                      <p className="text-sm text-muted-foreground mb-2">
                        Build your project website with minting pages, galleries, and roadmap displays
                      </p>
                      <Badge variant="secondary" className="text-xs">Intermediate</Badge>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-lg border border-border hover:border-primary/50 transition-colors">
                    <div className="bg-red-500/10 p-3 rounded-lg">
                      <Megaphone className="w-6 h-6 text-red-500" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-lg mb-2">Marketing Strategies</h4>
                      <p className="text-sm text-muted-foreground mb-2">
                        Learn effective promotion tactics, partnership opportunities, and growth hacking
                      </p>
                      <Badge variant="secondary" className="text-xs">Intermediate</Badge>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-lg border border-border hover:border-primary/50 transition-colors">
                    <div className="bg-cyan-500/10 p-3 rounded-lg">
                      <TrendingUp className="w-6 h-6 text-cyan-500" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-lg mb-2">Project Analytics</h4>
                      <p className="text-sm text-muted-foreground mb-2">
                        Track metrics, analyze holder behavior, and optimize your project strategy
                      </p>
                      <Badge variant="secondary" className="text-xs">Advanced</Badge>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Incentives & Rewards */}
          <Card className="mb-12 border-yellow-500/20 bg-gradient-to-br from-yellow-500/5 to-orange-500/5">
            <CardHeader>
              <CardTitle className="text-3xl flex items-center gap-3">
                <Gift className="w-8 h-8 text-yellow-500" />
                Incentives & Rewards
              </CardTitle>
              <CardDescription className="text-base">
                Earn recognition and exclusive benefits as you progress
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-4 gap-6">
                <div className="text-center p-6 rounded-lg bg-background/50 border border-border">
                  <div className="bg-blue-500/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Sparkles className="w-8 h-8 text-blue-500" />
                  </div>
                  <h4 className="font-semibold mb-2">XP System</h4>
                  <p className="text-sm text-muted-foreground">
                    Earn XP for completing modules and level up your profile
                  </p>
                </div>

                <div className="text-center p-6 rounded-lg bg-background/50 border border-border">
                  <div className="bg-purple-500/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Award className="w-8 h-8 text-purple-500" />
                  </div>
                  <h4 className="font-semibold mb-2">Certificates</h4>
                  <p className="text-sm text-muted-foreground">
                    Receive NFT certificates upon completing bootcamp
                  </p>
                </div>

                <div className="text-center p-6 rounded-lg bg-background/50 border border-border">
                  <div className="bg-green-500/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Trophy className="w-8 h-8 text-green-500" />
                  </div>
                  <h4 className="font-semibold mb-2">Leaderboards</h4>
                  <p className="text-sm text-muted-foreground">
                    Compete with peers and showcase your achievements
                  </p>
                </div>

                <div className="text-center p-6 rounded-lg bg-background/50 border border-border">
                  <div className="bg-orange-500/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CheckCircle2 className="w-8 h-8 text-orange-500" />
                  </div>
                  <h4 className="font-semibold mb-2">Verified Badge</h4>
                  <p className="text-sm text-muted-foreground">
                    Graduate projects get verified status on Lumio
                  </p>
                </div>
              </div>

              <div className="mt-8 p-6 rounded-lg bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/20">
                <div className="flex items-start gap-4">
                  <Gift className="w-10 h-10 text-primary flex-shrink-0" />
                  <div>
                    <h4 className="text-xl font-semibold mb-2">Exclusive Benefits for Graduates</h4>
                    <ul className="space-y-2 text-muted-foreground">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                        Priority spotlight placement on Lumio homepage
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                        Verified creator badge and collection verification
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                        Access to exclusive creator network and partnerships
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                        Marketing support and promotional campaigns
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                        Technical support and development guidance
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Header */}
          <div className="mb-12 text-center">
            <div className="flex items-center justify-center gap-3 mb-4">
              <GraduationCap className="w-12 h-12 text-primary" />
              <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                Your Learning Journey
              </h1>
            </div>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Track your progress, complete classes, and earn rewards as you master the Gravity ecosystem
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

      {/* Bootcamp Signup Dialog */}
      <BootcampSignupDialog 
        open={showSignupDialog} 
        onOpenChange={setShowSignupDialog}
      />

      {/* Floating Video Button */}
      {selectedClass && (
        <FloatingVideoButton 
          videoUrl={selectedClass.video_url}
          onOpenVideoPanel={() => setSelectedClass(selectedClass)}
        />
      )}

      <Footer />
    </div>
  );
}
