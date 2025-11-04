import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Edit, Trash2, Eye, EyeOff } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AdminBootcampSignups from "./AdminBootcampSignups";

interface BootcampClass {
  id: string;
  title: string;
  description: string;
  video_url: string;
  video_duration?: number;
  scheduled_date: string;
  instructor_name?: string;
  category?: string;
  difficulty?: string;
  xp_reward: number;
  thumbnail_url?: string;
  is_published: boolean;
}

export function AdminBootcamp() {
  const [activeTab, setActiveTab] = useState("classes");
  const [classes, setClasses] = useState<BootcampClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingClass, setEditingClass] = useState<BootcampClass | null>(null);
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    video_url: "",
    video_duration: 0,
    scheduled_date: "",
    instructor_name: "",
    category: "",
    difficulty: "beginner" as "beginner" | "intermediate" | "advanced",
    xp_reward: 10,
    thumbnail_url: "",
    is_published: false,
  });

  useEffect(() => {
    fetchClasses();
  }, []);

  const fetchClasses = async () => {
    try {
      const { data, error } = await supabase
        .from("bootcamp_classes")
        .select("*")
        .order("scheduled_date", { ascending: true });

      if (error) throw error;
      setClasses(data || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to load classes",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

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
      is_published: false,
    });
    setEditingClass(null);
  };

  const handleAddClass = async () => {
    try {
      const { error } = await supabase.from("bootcamp_classes").insert([
        {
          ...formData,
          scheduled_date: new Date(formData.scheduled_date).toISOString(),
        },
      ]);

      if (error) throw error;

      toast({
        title: "✅ Class Added",
        description: `${formData.title} has been added to the bootcamp schedule.`,
      });

      resetForm();
      fetchClasses();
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
        description: "The class has been updated successfully.",
      });

      resetForm();
      fetchClasses();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDeleteClass = async (id: string) => {
    if (!confirm("Are you sure you want to delete this class?")) return;

    try {
      const { error } = await supabase.from("bootcamp_classes").delete().eq("id", id);

      if (error) throw error;

      toast({
        title: "✅ Class Deleted",
        description: "The class has been removed.",
      });

      fetchClasses();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleTogglePublish = async (classItem: BootcampClass) => {
    try {
      const { error } = await supabase
        .from("bootcamp_classes")
        .update({ is_published: !classItem.is_published })
        .eq("id", classItem.id);

      if (error) throw error;

      toast({
        title: classItem.is_published ? "📝 Class Unpublished" : "🚀 Class Published",
        description: classItem.is_published
          ? "Class is now hidden from students"
          : "Class is now visible to students",
      });

      fetchClasses();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const startEdit = (classItem: BootcampClass) => {
    setEditingClass(classItem);
    setFormData({
      title: classItem.title,
      description: classItem.description || "",
      video_url: classItem.video_url,
      video_duration: classItem.video_duration || 0,
      scheduled_date: new Date(classItem.scheduled_date).toISOString().split("T")[0],
      instructor_name: classItem.instructor_name || "",
      category: classItem.category || "",
      difficulty: (classItem.difficulty as any) || "beginner",
      xp_reward: classItem.xp_reward,
      thumbnail_url: classItem.thumbnail_url || "",
      is_published: classItem.is_published,
    });
  };

  if (loading) {
    return <div className="text-center py-8">Loading classes...</div>;
  }

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="classes">Classes</TabsTrigger>
          <TabsTrigger value="participants">Participants</TabsTrigger>
        </TabsList>

        <TabsContent value="classes" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{editingClass ? "Edit Class" : "Add New Class"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Title</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Introduction to NFTs"
              />
            </div>
            <div>
              <Label>Instructor</Label>
              <Input
                value={formData.instructor_name}
                onChange={(e) => setFormData({ ...formData, instructor_name: e.target.value })}
                placeholder="John Doe"
              />
            </div>
          </div>

          <div>
            <Label>Description</Label>
            <Textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Learn the basics of NFTs..."
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Video URL</Label>
              <Input
                value={formData.video_url}
                onChange={(e) => setFormData({ ...formData, video_url: e.target.value })}
                placeholder="https://youtube.com/..."
              />
            </div>
            <div>
              <Label>Thumbnail URL</Label>
              <Input
                value={formData.thumbnail_url}
                onChange={(e) => setFormData({ ...formData, thumbnail_url: e.target.value })}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4">
            <div>
              <Label>Scheduled Date</Label>
              <Input
                type="date"
                value={formData.scheduled_date}
                onChange={(e) => setFormData({ ...formData, scheduled_date: e.target.value })}
              />
            </div>
            <div>
              <Label>Duration (mins)</Label>
              <Input
                type="number"
                value={formData.video_duration}
                onChange={(e) => setFormData({ ...formData, video_duration: parseInt(e.target.value) })}
              />
            </div>
            <div>
              <Label>XP Reward</Label>
              <Input
                type="number"
                value={formData.xp_reward}
                onChange={(e) => setFormData({ ...formData, xp_reward: parseInt(e.target.value) })}
              />
            </div>
            <div>
              <Label>Difficulty</Label>
              <Select
                value={formData.difficulty}
                onValueChange={(value: any) => setFormData({ ...formData, difficulty: value })}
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
          </div>

          <div className="flex gap-2">
            <Button onClick={editingClass ? handleUpdateClass : handleAddClass} className="flex-1">
              <Plus className="w-4 h-4 mr-2" />
              {editingClass ? "Update Class" : "Add Class"}
            </Button>
            {editingClass && (
              <Button onClick={resetForm} variant="outline">
                Cancel
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Manage Classes ({classes.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {classes.map((classItem) => (
              <div
                key={classItem.id}
                className="flex items-center justify-between p-4 border rounded-lg"
              >
                <div className="flex-1">
                  <h3 className="font-semibold">{classItem.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {new Date(classItem.scheduled_date).toLocaleDateString()} • {classItem.instructor_name}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant={classItem.is_published ? "default" : "outline"}
                    onClick={() => handleTogglePublish(classItem)}
                  >
                    {classItem.is_published ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => startEdit(classItem)}>
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleDeleteClass(classItem.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="participants">
          <AdminBootcampSignups />
        </TabsContent>
      </Tabs>
    </div>
  );
}
