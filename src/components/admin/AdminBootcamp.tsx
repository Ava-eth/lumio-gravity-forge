import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useBootcampClasses } from "@/hooks/useBootcamp";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Plus,
  Calendar,
  Users,
  Trophy,
  Edit,
  Trash2,
  Sparkles,
  GraduationCap,
  TrendingUp,
} from "lucide-react";

const CATEGORIES = [
  "NFT Basics",
  "Smart Contracts",
  "Design & Creation",
  "Marketing",
  "Community Building",
  "Security",
  "NFT Gaming",
  "Music NFTs",
  "Legal & Rights",
  "Sustainability",
];

const DIFFICULTIES = ["Beginner", "Intermediate", "Advanced"];

interface ClassFormData {
  title: string;
  description: string;
  video_url: string;
  scheduled_date: string;
  category: string;
  difficulty: string;
  instructor_name: string;
  instructor_bio: string;
  xp_reward: number;
}

export function AdminBootcamp() {
  const { classes, loading, refetch } = useBootcampClasses();
  const { toast } = useToast();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<string | null>(null);
  const [formData, setFormData] = useState<ClassFormData>({
    title: "",
    description: "",
    video_url: "",
    scheduled_date: "",
    category: "NFT Basics",
    difficulty: "Beginner",
    instructor_name: "",
    instructor_bio: "",
    xp_reward: 10,
  });

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      video_url: "",
      scheduled_date: "",
      category: "NFT Basics",
      difficulty: "Beginner",
      instructor_name: "",
      instructor_bio: "",
      xp_reward: 10,
    });
    setEditingClass(null);
  };

  const handleAddClass = async () => {
    try {
      const { error } = await supabase.from("bootcamp_classes").insert([
        {
          ...formData,
          scheduled_date: new Date(formData.scheduled_date).toISOString(),
          published: true,
        },
      ]);

      if (error) throw error;

      toast({
        title: "✅ Class Added",
        description: `${formData.title} has been added to the bootcamp schedule.`,
      });

      resetForm();
      setIsAddDialogOpen(false);
      refetch();
    } catch (error: any) {
      toast({
        title: "❌ Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleEditClass = async () => {
    if (!editingClass) return;

    try {
      const { error } = await supabase
        .from("bootcamp_classes")
        .update({
          ...formData,
          scheduled_date: new Date(formData.scheduled_date).toISOString(),
        })
        .eq("id", editingClass);

      if (error) throw error;

      toast({
        title: "✅ Class Updated",
        description: `${formData.title} has been updated.`,
      });

      resetForm();
      refetch();
    } catch (error: any) {
      toast({
        title: "❌ Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDeleteClass = async (classId: string, title: string) => {
    if (!confirm(`Are you sure you want to delete "${title}"?`)) return;

    try {
      const { error } = await supabase
        .from("bootcamp_classes")
        .delete()
        .eq("id", classId);

      if (error) throw error;

      toast({
        title: "🗑️ Class Deleted",
        description: `${title} has been removed from the bootcamp.`,
      });

      refetch();
    } catch (error: any) {
      toast({
        title: "❌ Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleEditClick = (classItem: any) => {
    setFormData({
      title: classItem.title,
      description: classItem.description,
      video_url: classItem.video_url,
      scheduled_date: new Date(classItem.scheduled_date).toISOString().slice(0, 16),
      category: classItem.category || "NFT Basics",
      difficulty: classItem.difficulty || "Beginner",
      instructor_name: classItem.instructor_name || "",
      instructor_bio: classItem.instructor_bio || "",
      xp_reward: classItem.xp_reward,
    });
    setEditingClass(classItem.id);
  };

  const totalXPAvailable = classes.reduce((sum, c) => sum + c.xp_reward, 0);

  if (loading) {
    return (
      <div className="text-center py-12">
        <GraduationCap className="w-16 h-16 mx-auto mb-4 animate-pulse text-primary" />
        <p className="text-muted-foreground">Loading Bootcamp Management...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold flex items-center gap-2">
            <GraduationCap className="w-8 h-8 text-primary" />
            Bootcamp Management
          </h2>
          <p className="text-muted-foreground mt-1">
            Manage educational classes, schedule, and student progress
          </p>
        </div>

        <Dialog
          open={isAddDialogOpen || !!editingClass}
          onOpenChange={(open) => {
            setIsAddDialogOpen(open);
            if (!open) resetForm();
          }}
        >
          <DialogTrigger asChild>
            <Button size="lg">
              <Plus className="w-5 h-5 mr-2" />
              Add Class
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingClass ? "Edit Class" : "Add New Class"}
              </DialogTitle>
              <DialogDescription>
                {editingClass
                  ? "Update the class details below."
                  : "Fill in the details to create a new bootcamp class."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div>
                <Label htmlFor="title">Class Title *</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  placeholder="Introduction to NFT Creation"
                />
              </div>

              <div>
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Learn the fundamentals of creating NFTs..."
                  rows={4}
                />
              </div>

              <div>
                <Label htmlFor="video_url">Video URL *</Label>
                <Input
                  id="video_url"
                  type="url"
                  value={formData.video_url}
                  onChange={(e) =>
                    setFormData({ ...formData, video_url: e.target.value })
                  }
                  placeholder="https://www.youtube.com/watch?v=..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="category">Category *</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) =>
                      setFormData({ ...formData, category: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="difficulty">Difficulty *</Label>
                  <Select
                    value={formData.difficulty}
                    onValueChange={(value) =>
                      setFormData({ ...formData, difficulty: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DIFFICULTIES.map((diff) => (
                        <SelectItem key={diff} value={diff}>
                          {diff}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="scheduled_date">Scheduled Date & Time *</Label>
                  <Input
                    id="scheduled_date"
                    type="datetime-local"
                    value={formData.scheduled_date}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        scheduled_date: e.target.value,
                      })
                    }
                  />
                </div>

                <div>
                  <Label htmlFor="xp_reward">XP Reward *</Label>
                  <Input
                    id="xp_reward"
                    type="number"
                    min="1"
                    value={formData.xp_reward}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        xp_reward: parseInt(e.target.value) || 10,
                      })
                    }
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="instructor_name">Instructor Name</Label>
                <Input
                  id="instructor_name"
                  value={formData.instructor_name}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      instructor_name: e.target.value,
                    })
                  }
                  placeholder="Alex Chen"
                />
              </div>

              <div>
                <Label htmlFor="instructor_bio">Instructor Bio</Label>
                <Textarea
                  id="instructor_bio"
                  value={formData.instructor_bio}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      instructor_bio: e.target.value,
                    })
                  }
                  placeholder="Senior blockchain developer with 5+ years experience..."
                  rows={3}
                />
              </div>

              <Button
                className="w-full"
                size="lg"
                onClick={editingClass ? handleEditClass : handleAddClass}
                disabled={
                  !formData.title ||
                  !formData.description ||
                  !formData.video_url ||
                  !formData.scheduled_date
                }
              >
                {editingClass ? "Update Class" : "Create Class"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Classes</CardTitle>
            <Calendar className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{classes.length}</div>
            <p className="text-xs text-muted-foreground">
              Scheduled in bootcamp
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total XP Available</CardTitle>
            <Sparkles className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalXPAvailable}</div>
            <p className="text-xs text-muted-foreground">
              Across all classes
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Max Level</CardTitle>
            <Trophy className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Math.floor(totalXPAvailable / 100) + 1}
            </div>
            <p className="text-xs text-muted-foreground">
              With all classes completed
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Classes Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Classes</CardTitle>
          <CardDescription>
            Manage bootcamp classes, schedule, and curriculum
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Difficulty</TableHead>
                <TableHead>Scheduled</TableHead>
                <TableHead>Instructor</TableHead>
                <TableHead className="text-right">XP</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {classes.map((classItem) => (
                <TableRow key={classItem.id}>
                  <TableCell className="font-medium max-w-xs">
                    <div className="truncate">{classItem.title}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{classItem.category}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        classItem.difficulty === "Beginner"
                          ? "bg-green-500/10"
                          : classItem.difficulty === "Intermediate"
                          ? "bg-yellow-500/10"
                          : "bg-red-500/10"
                      }
                    >
                      {classItem.difficulty}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(classItem.scheduled_date).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-sm">
                    {classItem.instructor_name || "-"}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    +{classItem.xp_reward}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEditClick(classItem)}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          handleDeleteClass(classItem.id, classItem.title)
                        }
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
