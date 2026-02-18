import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useBootcampClasses, useUserProgress, useUserXP, useBootcampActions } from "@/hooks/useBootcamp";
import { useWallet } from "@/hooks/useWallet";
import BootcampSignupDialog from "@/components/bootcamp/BootcampSignupDialog";
import AssignmentSubmission from "@/components/bootcamp/AssignmentSubmission";
import { awardLP } from "@/services/lpPurchaseApi";
import { useToast } from "@/hooks/use-toast";
import {
  GraduationCap, Trophy, Calendar, Clock, PlayCircle, CheckCircle2, TrendingUp,
  Users, Palette, Rocket, Shield, Code, Heart, Zap, Gift, Award, BookOpen,
  Building, Megaphone, ChevronLeft, ChevronRight, Briefcase, Star, Target,
  Diamond, Play, AlertTriangle, Info, CheckCircle, XCircle, X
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
  const { progress, loading: loadingProgress, refetch: refetchProgress } = useUserProgress(address);
  const { xp, refetch: refetchXP } = useUserXP(address);
  const { updateProgress } = useBootcampActions(address);
  const [selectedClass, setSelectedClass] = useState<BootcampClass | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showSignupDialog, setShowSignupDialog] = useState(false);
  const [announcements, setAnnouncements] = useState<{ id: string; message: string; type: string }[]>([]);
  const [dismissedAnnouncements, setDismissedAnnouncements] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  // Fetch active announcements
  useEffect(() => {
    const fetchAnnouncements = async () => {
      const { data } = await supabase
        .from('bootcamp_announcements')
        .select('id, message, type')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      if (data) setAnnouncements(data);
    };
    fetchAnnouncements();
  }, []);

  const LP_PER_CLASS = 1000;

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
      description: "Complete modules to earn LP, level up, and unlock exclusive rewards and recognition",
      icon: Trophy,
      gradient: "from-red-500 to-orange-500",
    },
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % carouselSlides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const nextSlide = () => setCurrentSlide((prev) => (prev + 1) % carouselSlides.length);
  const prevSlide = () => setCurrentSlide((prev) => (prev - 1 + carouselSlides.length) % carouselSlides.length);

  const getProgressForClass = (classId: string) => progress.find((p) => p.class_id === classId);
  const isClassCompleted = (classId: string) => getProgressForClass(classId)?.completed || false;
  const isClassAvailable = (scheduledDate: string) => new Date(scheduledDate) <= new Date();

  // Find the next class to continue (first available, not completed, with or without progress)
  const getNextContinueClass = (): BootcampClass | null => {
    // First: find a class with progress but not completed
    const inProgress = classes.find((c) => {
      const p = getProgressForClass(c.id);
      return p && !p.completed && p.watch_progress > 0 && isClassAvailable(c.scheduled_date);
    });
    if (inProgress) return inProgress;

    // Second: find the first available class not completed
    const nextAvailable = classes.find((c) => isClassAvailable(c.scheduled_date) && !isClassCompleted(c.id));
    return nextAvailable || null;
  };

  const continueClass = getNextContinueClass();

  const handleWatchClass = (classItem: BootcampClass) => setSelectedClass(classItem);

  const handleCompleteClass = async () => {
    if (!selectedClass || !address) return;
    await updateProgress(selectedClass.id, 100, selectedClass.xp_reward);

    // Award LP via the LP API (same as Rewards page)
    try {
      const claimId = `bootcamp-${selectedClass.id}-${address}-${Date.now()}`;
      await awardLP({
        wallet_address: address,
        amount: LP_PER_CLASS,
        reward_type: 'bootcamp_class',
        reward_card_id: selectedClass.id,
        reward_card_title: selectedClass.title,
        claim_id: claimId,
      });
      toast({
        title: '🎉 Class Completed!',
        description: `You earned ${LP_PER_CLASS} LP!`,
      });
    } catch (err: any) {
      console.error('LP award error:', err);
      // Still mark as complete even if LP award fails
      toast({
        title: '✅ Class Completed!',
        description: 'Progress saved. LP reward may be delayed.',
      });
    }

    refetchProgress();
    refetchXP();
    setSelectedClass(null);
  };

  const getDifficultyColor = (difficulty?: string) => {
    switch (difficulty?.toLowerCase()) {
      case "beginner": return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
      case "intermediate": return "bg-amber-500/15 text-amber-400 border-amber-500/30";
      case "advanced": return "bg-rose-500/15 text-rose-400 border-rose-500/30";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const completedCount = classes.filter((c) => isClassCompleted(c.id)).length;
  const overallProgress = classes.length > 0 ? (completedCount / classes.length) * 100 : 0;

  // Learning modules data
  const modules = [
    { icon: Code, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20", title: "NFT Collection Creation", desc: "Deploy ERC-721 collections, configure minting parameters, and manage supply limits", level: "Beginner" },
    { icon: Palette, color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/20", title: "Metadata Management", desc: "Master IPFS storage, metadata standards, and image optimization for your NFTs", level: "Intermediate" },
    { icon: Shield, color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20", title: "Galxe Passport Verification", desc: "Integrate Galxe Passport for sybil resistance and exclusive holder benefits", level: "Advanced" },
    { icon: Zap, color: "text-orange-400", bg: "bg-orange-500/10 border-orange-500/20", title: "Smart Contract Development", desc: "Build custom NFT contracts with advanced features like staking, airdrops, and utilities", level: "Advanced" },
    { icon: Heart, color: "text-pink-400", bg: "bg-pink-500/10 border-pink-500/20", title: "Community Building", desc: "Strategies for growing Discord, Twitter, and engaging your collector community", level: "Beginner" },
    { icon: Building, color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20", title: "Website Development", desc: "Build your project website with minting pages, galleries, and roadmap displays", level: "Intermediate" },
    { icon: Megaphone, color: "text-rose-400", bg: "bg-rose-500/10 border-rose-500/20", title: "Marketing Strategies", desc: "Learn effective promotion tactics, partnership opportunities, and growth hacking", level: "Intermediate" },
    { icon: TrendingUp, color: "text-cyan-400", bg: "bg-cyan-500/10 border-cyan-500/20", title: "Project Analytics", desc: "Track metrics, analyze holder behavior, and optimize your project strategy", level: "Advanced" },
  ];

  const rewards = [
    { icon: Diamond, color: "text-cyan-400", bg: "bg-cyan-500/10", title: "LP System", desc: "Earn LP for completing modules and level up your profile" },
    { icon: Award, color: "text-purple-400", bg: "bg-purple-500/10", title: "Certificates", desc: "Receive NFT certificates upon completing bootcamp" },
    { icon: Trophy, color: "text-emerald-400", bg: "bg-emerald-500/10", title: "Leaderboards", desc: "Compete with peers and showcase your achievements" },
    { icon: CheckCircle2, color: "text-orange-400", bg: "bg-orange-500/10", title: "Verified Badge", desc: "Graduate projects get verified status on Lumio" },
  ];

  const graduateBenefits = [
    "Priority spotlight placement on Lumio homepage",
    "Verified creator badge and collection verification",
    "Access to exclusive creator network and partnerships",
    "Marketing support and promotional campaigns",
    "Technical support and development guidance",
  ];

  if (loadingClasses || loadingProgress) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="container mx-auto px-4 py-20 flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <div className="relative mx-auto w-20 h-20">
              <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
              <div className="relative flex items-center justify-center w-20 h-20 rounded-full bg-primary/10">
                <GraduationCap className="w-10 h-10 text-primary animate-pulse" />
              </div>
            </div>
            <p className="text-muted-foreground text-lg">Loading Bootcamp...</p>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      {/* ─── ANNOUNCEMENT BANNER ─── */}
      {announcements.filter(a => !dismissedAnnouncements.has(a.id)).map(a => {
        const styles: Record<string, { bg: string; border: string; icon: typeof AlertTriangle }> = {
          warning: { bg: 'bg-amber-500/10', border: 'border-amber-500/30', icon: AlertTriangle },
          info: { bg: 'bg-blue-500/10', border: 'border-blue-500/30', icon: Info },
          success: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', icon: CheckCircle },
          error: { bg: 'bg-red-500/10', border: 'border-red-500/30', icon: XCircle },
        };
        const style = styles[a.type] || styles.warning;
        const Icon = style.icon;
        return (
          <div key={a.id} className={`${style.bg} border-b ${style.border} px-4 py-2.5 flex items-center gap-3`}>
            <Icon className="w-4 h-4 shrink-0 text-foreground/70" />
            <p className="text-sm text-foreground/80 flex-1">{a.message}</p>
            <button
              onClick={() => setDismissedAnnouncements(prev => new Set(prev).add(a.id))}
              className="text-foreground/40 hover:text-foreground/70 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}

      <div className="flex-1">
        {/* ─── HERO CAROUSEL with padding ─── */}
        <div className="px-4 md:px-8 pt-4">
          <div className="relative overflow-hidden rounded-2xl">
            <div className="relative h-[280px] sm:h-[340px] md:h-[400px]">
              {carouselSlides.map((slide, index) => {
                const Icon = slide.icon;
                return (
                  <div
                    key={index}
                    className={`absolute inset-0 transition-all duration-700 ease-in-out ${
                      index === currentSlide ? "opacity-100 scale-100" : "opacity-0 scale-105"
                    }`}
                  >
                    <div className={`h-full bg-gradient-to-br ${slide.gradient} flex flex-col items-center justify-center text-white text-center px-6`}>
                      <div className="bg-white/15 backdrop-blur-sm p-5 rounded-2xl mb-6">
                        <Icon className="w-12 h-12 md:w-16 md:h-16" />
                      </div>
                      <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold mb-3 tracking-tight">{slide.title}</h2>
                      <p className="text-sm sm:text-base md:text-lg max-w-2xl opacity-90 leading-relaxed">{slide.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              onClick={prevSlide}
              className="absolute left-3 md:left-6 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 backdrop-blur-sm text-white p-2.5 rounded-full transition-all"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={nextSlide}
              className="absolute right-3 md:right-6 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 backdrop-blur-sm text-white p-2.5 rounded-full transition-all"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex gap-2">
              {carouselSlides.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentSlide(index)}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    index === currentSlide ? "bg-white w-8" : "bg-white/40 w-2"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="container mx-auto px-4 py-10 space-y-10">
          {/* ─── CTA BANNER ─── */}
          <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/8 via-purple-500/8 to-pink-500/8 p-6 md:p-8">
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
            <div className="relative flex flex-col sm:flex-row items-center justify-between gap-5">
              <div className="text-center sm:text-left flex-1">
                <h3 className="text-xl md:text-2xl font-bold mb-1.5 flex items-center gap-2 justify-center sm:justify-start">
                  <Users className="w-5 h-5 text-primary" />
                  Join the Bootcamp!
                </h3>
                <p className="text-sm text-muted-foreground max-w-lg">
                  Sign up now to track your progress and connect with other creators building on Gravity Chain
                </p>
              </div>
              <Button
                size="lg"
                onClick={() => setShowSignupDialog(true)}
                className="bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 shadow-lg shadow-primary/20 whitespace-nowrap"
              >
                Sign Up for Free
              </Button>
            </div>
          </div>

          {/* ─── LP PROGRESS DASHBOARD ─── */}
          {address && xp && (
            <div className="rounded-2xl border border-cyan-500/15 bg-gradient-to-br from-cyan-500/5 to-accent/5 p-6 md:p-8">
              <div className="flex items-center gap-2.5 mb-6">
                <div className="p-2 rounded-lg bg-cyan-500/10">
                  <Diamond className="w-5 h-5 text-cyan-400" />
                </div>
                <h3 className="text-xl font-bold">Your Progress</h3>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                <div className="rounded-xl bg-background/60 border border-border/50 p-4 text-center">
                  <div className="text-2xl md:text-3xl font-bold text-cyan-400">{completedCount * LP_PER_CLASS}</div>
                  <div className="text-xs text-muted-foreground mt-1 flex items-center justify-center gap-1">
                    <Diamond className="w-3 h-3" /> Total LP Earned
                  </div>
                </div>
                <div className="rounded-xl bg-background/60 border border-border/50 p-4 text-center">
                  <div className="text-2xl md:text-3xl font-bold text-accent">Lv. {xp.current_level || 1}</div>
                  <div className="text-xs text-muted-foreground mt-1">Current Level</div>
                  <Progress value={(xp.total_xp || 0) % 100} className="mt-2 h-1.5" />
                </div>
                <div className="rounded-xl bg-background/60 border border-border/50 p-4 text-center">
                  <div className="text-2xl md:text-3xl font-bold text-emerald-500 flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-5 h-5" />
                    {completedCount}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">Completed</div>
                </div>
                <div className="rounded-xl bg-background/60 border border-border/50 p-4 text-center">
                  <div className="text-2xl md:text-3xl font-bold text-blue-500 flex items-center justify-center gap-1.5">
                    <Target className="w-5 h-5" />
                    {classes.length - completedCount}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">Remaining</div>
                </div>
              </div>

              {/* Overall progress bar */}
              <div className="mt-6">
                <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                  <span>Overall Progress</span>
                  <span>{Math.round(overallProgress)}%</span>
                </div>
                <Progress value={overallProgress} className="h-2" />
              </div>
            </div>
          )}

          {!address && (
            <div className="rounded-2xl border border-orange-500/30 bg-orange-500/5 p-6 text-center">
              <Diamond className="w-10 h-10 mx-auto mb-2 text-cyan-400" />
              <p className="font-medium">Connect your wallet to track progress and earn LP!</p>
            </div>
          )}

          {/* ─── BOOTCAMP GUIDE (Collapsible) ─── */}
          <div className="rounded-2xl border border-border/50 bg-card/30 overflow-hidden">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="overview" className="border-b border-border/30">
                <AccordionTrigger className="px-5 py-4 hover:no-underline hover:bg-muted/30">
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-primary/10">
                      <GraduationCap className="w-4 h-4 text-primary" />
                    </div>
                    <span className="font-semibold text-sm">Bootcamp Overview</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-5 pb-5">
                  <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                    The Lumio Bootcamp is designed to empower creators and NFT projects to successfully launch and grow
                    on the Gravity Chain ecosystem. Whether you're a first-time creator or an experienced developer,
                    our comprehensive curriculum will guide you through every step of building a thriving NFT community.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { icon: Rocket, color: "text-blue-400", label: "Launch Projects", desc: "Deploy your NFT collections on Gravity Chain" },
                      { icon: Users, color: "text-emerald-400", label: "Build Community", desc: "Engage and grow your collector base" },
                      { icon: Trophy, color: "text-amber-400", label: "Earn Rewards", desc: "Get recognized and rewarded for progress" },
                    ].map((item, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-background/60 border border-border/50">
                        <item.icon className={`w-4 h-4 ${item.color} flex-shrink-0 mt-0.5`} />
                        <div>
                          <h4 className="font-semibold text-xs">{item.label}</h4>
                          <p className="text-[11px] text-muted-foreground mt-0.5">{item.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="modules" className="border-b border-border/30">
                <AccordionTrigger className="px-5 py-4 hover:no-underline hover:bg-muted/30">
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-primary/10">
                      <BookOpen className="w-4 h-4 text-primary" />
                    </div>
                    <span className="font-semibold text-sm">Learning Modules</span>
                    <Badge variant="secondary" className="text-[10px] ml-1">{modules.length} modules</Badge>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-5 pb-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {modules.map((mod, i) => {
                      const Icon = mod.icon;
                      return (
                        <div key={i} className={`rounded-lg border p-4 ${mod.bg}`}>
                          <div className="flex items-start gap-2.5">
                            <div className="p-1.5 rounded bg-background/60 flex-shrink-0">
                              <Icon className={`w-4 h-4 ${mod.color}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <span className="text-[9px] font-mono text-muted-foreground uppercase tracking-wider">Module {String(i + 1).padStart(2, "0")}</span>
                              <h4 className="font-semibold text-xs mt-0.5 leading-snug">{mod.title}</h4>
                            </div>
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">{mod.desc}</p>
                          <Badge variant="outline" className={`mt-2 text-[9px] ${getDifficultyColor(mod.level)}`}>
                            {mod.level}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="rewards" className="border-0">
                <AccordionTrigger className="px-5 py-4 hover:no-underline hover:bg-muted/30">
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-amber-500/10">
                      <Gift className="w-4 h-4 text-amber-400" />
                    </div>
                    <span className="font-semibold text-sm">Incentives & Rewards</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-5 pb-5">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                    {rewards.map((r, i) => {
                      const Icon = r.icon;
                      return (
                        <div key={i} className="rounded-lg border border-border/50 bg-card/50 p-4 text-center">
                          <div className={`w-10 h-10 rounded-full ${r.bg} flex items-center justify-center mx-auto mb-2`}>
                            <Icon className={`w-5 h-5 ${r.color}`} />
                          </div>
                          <h4 className="font-semibold text-xs mb-0.5">{r.title}</h4>
                          <p className="text-[11px] text-muted-foreground leading-relaxed">{r.desc}</p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="rounded-lg border border-primary/20 bg-gradient-to-r from-primary/5 to-accent/5 p-4">
                    <div className="flex items-start gap-3">
                      <Star className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="font-semibold text-sm mb-2">Exclusive Benefits for Graduates</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {graduateBenefits.map((benefit, i) => (
                            <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground">
                              <CheckCircle2 className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                              <span>{benefit}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>

          {/* ─── YOUR LEARNING JOURNEY HEADER ─── */}
          <div className="text-center pt-4">
            <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-4">
              <GraduationCap className="w-5 h-5 text-primary" />
              <span className="text-sm font-medium text-primary">Your Learning Journey</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent mb-2">
              Scheduled Classes
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto text-sm">
              Track your progress, complete classes, and earn LP rewards as you master the Gravity ecosystem
            </p>
          </div>

          {/* ─── CLASSES HEADER BAR ─── */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              <span className="font-semibold">{classes.length} classes available</span>
            </div>
            {classes.length > 0 && (
              <Badge variant="outline" className="text-xs">
                {completedCount}/{classes.length} completed
              </Badge>
            )}
          </div>

          {/* ─── CLASSES GRID ─── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {classes.map((classItem, idx) => {
              const classProgress = getProgressForClass(classItem.id);
              const completed = isClassCompleted(classItem.id);
              const available = isClassAvailable(classItem.scheduled_date);

              return (
                <Card
                  key={classItem.id}
                  className={`group relative overflow-hidden transition-all duration-300 hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-1 ${
                    completed
                      ? "border-emerald-500/30 bg-emerald-500/5"
                      : !available
                      ? "opacity-50 grayscale-[30%]"
                      : "hover:border-primary/30"
                  }`}
                >
                  {/* Top accent line */}
                  <div className={`h-1 w-full ${completed ? "bg-emerald-500" : available ? "bg-primary" : "bg-muted"}`} />

                  <CardHeader className="pb-2 pt-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                          Class {String(idx + 1).padStart(2, "0")}
                        </span>
                        <CardTitle className="text-base leading-snug mt-0.5 line-clamp-2 group-hover:text-primary transition-colors">
                          {classItem.title}
                        </CardTitle>
                      </div>
                      {completed && (
                        <div className="p-1 rounded-full bg-emerald-500/20 flex-shrink-0">
                          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {classItem.difficulty && (
                        <Badge variant="outline" className={`text-[10px] px-2 py-0 ${getDifficultyColor(classItem.difficulty)}`}>
                          {classItem.difficulty}
                        </Badge>
                      )}
                      {classItem.category && (
                        <Badge variant="secondary" className="text-[10px] px-2 py-0">
                          {classItem.category}
                        </Badge>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0">
                    <CardDescription className="text-xs line-clamp-2 leading-relaxed">
                      {classItem.description}
                    </CardDescription>

                    <div className="space-y-1 text-xs text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
                        {new Date(classItem.scheduled_date).toLocaleDateString("en-US", {
                          month: "short", day: "numeric", year: "numeric",
                        })}
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                        {new Date(classItem.scheduled_date).toLocaleTimeString("en-US", {
                          hour: "2-digit", minute: "2-digit",
                        })}
                      </div>
                      {classItem.instructor_name && (
                        <div className="flex items-center gap-2">
                          <GraduationCap className="w-3.5 h-3.5 flex-shrink-0" />
                          {classItem.instructor_name}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 text-xs font-semibold text-cyan-400">
                      <Diamond className="w-3.5 h-3.5" />
                      +{LP_PER_CLASS} LP
                    </div>

                    {classProgress && !completed && classProgress.watch_progress > 0 && (
                      <div>
                        <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                          <span>Progress</span>
                          <span>{Math.round(classProgress.watch_progress)}%</span>
                        </div>
                        <Progress value={classProgress.watch_progress} className="h-1.5" />
                      </div>
                    )}

                    <Button
                      className="w-full text-xs h-9"
                      disabled={!available || completed}
                      onClick={() => handleWatchClass(classItem)}
                      variant={completed ? "outline" : "default"}
                      size="sm"
                    >
                      {completed ? (
                        <><CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Completed</>
                      ) : !available ? (
                        <><Clock className="w-3.5 h-3.5 mr-1.5" /> Coming Soon</>
                      ) : (
                        <><PlayCircle className="w-3.5 h-3.5 mr-1.5" /> {classProgress ? "Continue" : "Watch Class"}</>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </div>

      {/* ─── VIDEO DIALOG ─── */}
      {selectedClass && (
        <Dialog open={!!selectedClass} onOpenChange={() => setSelectedClass(null)}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle className="text-xl">{selectedClass.title}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="aspect-video bg-black rounded-lg overflow-hidden">
                <iframe
                  src={selectedClass.video_url.replace("watch?v=", "embed/")}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">{selectedClass.description}</p>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  {selectedClass.instructor_name && (
                    <div className="flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4" />
                      {selectedClass.instructor_name}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-cyan-400 font-medium">
                    <Diamond className="w-4 h-4" />
                    +{LP_PER_CLASS} LP
                  </div>
                </div>
              </div>
              {address && !isClassCompleted(selectedClass.id) && (
                <Button className="w-full" size="lg" onClick={handleCompleteClass}>
                  <CheckCircle2 className="w-5 h-5 mr-2" />
                  Mark as Complete & Earn {LP_PER_CLASS} LP
                </Button>
              )}
              {/* Assignments for this class */}
              <AssignmentSubmission classId={selectedClass.id} />
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* ─── SIGNUP DIALOG ─── */}
      <BootcampSignupDialog open={showSignupDialog} onOpenChange={setShowSignupDialog} />

      {/* ─── FLOATING CONTINUE BUTTON ─── */}
      {continueClass && !selectedClass && (
        <div className="fixed bottom-6 right-6 z-50 group">
          <Button
            onClick={() => handleWatchClass(continueClass)}
            size="icon"
            className="h-14 w-14 rounded-full shadow-2xl hover:scale-110 transition-all duration-200 bg-gradient-to-br from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90"
          >
            <Play className="h-6 w-6 fill-current" />
          </Button>
          <div className="absolute bottom-full right-0 mb-2 px-3 py-1.5 bg-popover text-popover-foreground text-xs rounded-lg border border-border opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap pointer-events-none shadow-lg">
            Continue: {continueClass.title.length > 30 ? continueClass.title.slice(0, 30) + '…' : continueClass.title}
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
