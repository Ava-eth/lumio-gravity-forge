import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useBootcampClasses, type BootcampClass } from "@/hooks/useBootcamp";
import { GraduationCap, Plus, Edit, Trash, Calendar } from "lucide-react";

export function AdminBootcamp() {
  const { toast } = useToast();
  const { classes, loading, refetch } = useBootcampClasses();
  const [editingClass, setEditingClass] = useState<BootcampClass | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    video_url: "",
    video_duration: 0,
    scheduled_date: "",
    instructor_name: "",
    category: "",
    difficulty: "beginner",
    xp_reward: 10,
    thumbnail_url: "",
  });

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      video_url: "",
      video_duration: 0,
      scheduled_date: "",
      instructor_name: "",
      category: "",
      difficulty: "beginner",
      xp_reward: 10,
      thumbnail_url: "",
    });
    setEditingClass(null);
  };

  const handleAddClass = async () => {
    try {
      const { error } = await supabase.from("bootcamp_classes").insert([
        {
          ...formData,
          scheduled_date: new Date(formData.scheduled_date).toISOString(),
          is_published: true,
        },
      ]);

      if (error) throw error;

      toast({
        title: "✅ Class Added",
        description: `${formData.title} has been added to the bootcamp schedule.`,
      });

      resetForm();
      refetch();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleUpdateClass = async () => {
    if (!editingClass) return;

    try {
      const { error } = await supabase
        .from("bootcamp_classes")
        .update({
          ...formData,
          scheduled_date: new Date(formData.scheduled_date).toISOString(),
        })
        .eq("id", editingClass.id);

      if (error) throw error;

      toast({
        title: "✅ Class Updated",
        description: `${formData.title} has been updated.`,
      });

      resetForm();
      refetch();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDeleteClass = async (classId: string) => {
    if (!confirm("Are you sure you want to delete this class?")) return;

    try {
      const { error } = await supabase
        .from("bootcamp_classes")
        .delete()
        .eq("id", classId);

      if (error) throw error;

      toast({
        title: "🗑️ Class Deleted",
        description: "The class has been removed from the bootcamp.",
      });

      refetch();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleEdit = (classItem: BootcampClass) => {
    setEditingClass(classItem);
    setFormData({
      title: classItem.title,
      description: classItem.description || "",
      video_url: classItem.video_url,
      video_duration: classItem.video_duration || 0,
      scheduled_date: new Date(classItem.scheduled_date).toISOString().slice(0, 16),
      instructor_name: classItem.instructor_name || "",
      category: classItem.category || "",
      difficulty: classItem.difficulty || "beginner",
      xp_reward: classItem.xp_reward,
      thumbnail_url: classItem.thumbnail_url || "",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <GraduationCap className="h-6 w-6" />
        <h2 className="text-3xl font-bold">Bootcamp Management</h2>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Form Card */}
        <Card>
          <CardHeader>
            <CardTitle>{editingClass ? "Edit" : "Add"} Class</CardTitle>
            <CardDescription>
              {editingClass ? "Update" : "Create a new"} bootcamp class for users
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="NFT Smart Contract Development"
              />
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Learn how to create and deploy NFT contracts..."
              />
            </div>

            <div>
              <Label htmlFor="video_url">Video URL *</Label>
              <Input
                id="video_url"
                value={formData.video_url}
                onChange={(e) => setFormData({ ...formData, video_url: e.target.value })}
                placeholder="https://youtube.com/watch?v=..."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="video_duration">Duration (min)</Label>
                <Input
                  id="video_duration"
                  type="number"
                  value={formData.video_duration}
                  onChange={(e) => setFormData({ ...formData, video_duration: parseInt(e.target.value) })}
                />
              </div>

              <div>
                <Label htmlFor="xp_reward">XP Reward</Label>
                <Input
                  id="xp_reward"
                  type="number"
                  value={formData.xp_reward}
                  onChange={(e) => setFormData({ ...formData, xp_reward: parseInt(e.target.value) })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="scheduled_date">Scheduled Date *</Label>
              <Input
                id="scheduled_date"
                type="datetime-local"
                value={formData.scheduled_date}
                onChange={(e) => setFormData({ ...formData, scheduled_date: e.target.value })}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="instructor">Instructor</Label>
                <Input
                  id="instructor"
                  value={formData.instructor_name}
                  onChange={(e) => setFormData({ ...formData, instructor_name: e.target.value })}
                  placeholder="John Doe"
                />
              </div>

              <div>
                <Label htmlFor="category">Category</Label>
                <Input
                  id="category"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  placeholder="Smart Contracts"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="difficulty">Difficulty</Label>
              <Select
                value={formData.difficulty}
                onValueChange={(value) => setFormData({ ...formData, difficulty: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="beginner">Beginner</SelectItem>
                  <SelectItem value="intermediate">Intermediate</SelectItem>
                  <SelectItem value="advanced">Advanced</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="thumbnail">Thumbnail URL</Label>
              <Input
                id="thumbnail"
                value={formData.thumbnail_url}
                onChange={(e) => setFormData({ ...formData, thumbnail_url: e.target.value })}
                placeholder="https://..."
              />
            </div>

            <div className="flex gap-2">
              {editingClass ? (
                <>
                  <Button onClick={handleUpdateClass} className="flex-1">
                    Update Class
                  </Button>
                  <Button onClick={resetForm} variant="outline">
                    Cancel
                  </Button>
                </>
              ) : (
                <Button onClick={handleAddClass} className="w-full">
                  <Plus className="mr-2 h-4 w-4" />
                  Add Class
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Classes List */}
        <Card>
          <CardHeader>
            <CardTitle>Scheduled Classes ({classes.length})</CardTitle>
            <CardDescription>Manage your bootcamp curriculum</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground">Loading classes...</p>
            ) : classes.length === 0 ? (
              <p className="text-muted-foreground">No classes scheduled yet.</p>
            ) : (
              <div className="space-y-3">
                {classes.map((classItem) => (
                  <Card key={classItem.id} className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold">{classItem.title}</h4>
                        <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          {new Date(classItem.scheduled_date).toLocaleDateString()}
                        </div>
                        <div className="mt-1 flex gap-2 text-xs">
                          <span className="rounded-full bg-primary/10 px-2 py-0.5">
                            {classItem.difficulty}
                          </span>
                          <span className="rounded-full bg-secondary px-2 py-0.5">
                            {classItem.xp_reward} XP
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleEdit(classItem)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteClass(classItem.id)}
                        >
                          <Trash className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
