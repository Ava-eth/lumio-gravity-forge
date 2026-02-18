import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Edit, Trash2, Eye, EyeOff, Save, FileText, ClipboardCheck, Megaphone } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import AdminBootcampSignups from "./AdminBootcampSignups";
import AdminBootcampSubmissions from "./AdminBootcampSubmissions";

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
  lp_reward?: number;
  thumbnail_url?: string;
  is_published: boolean;
}

interface Assignment {
  id: string;
  class_id: string;
  title: string;
  description?: string;
  assignment_type: string;
  is_compulsory: boolean;
  passing_score: number;
  max_attempts: number;
  questions: any[];
  sort_order: number;
  is_active: boolean;
}

interface PageContent {
  id: string;
  section_key: string;
  section_label: string;
  content: any;
  is_active: boolean;
  sort_order: number;
}

interface Announcement {
  id: string;
  message: string;
  type: string;
  is_active: boolean;
  created_at: string;
}

export function AdminBootcamp() {
  const [activeTab, setActiveTab] = useState("classes");
  const [classes, setClasses] = useState<BootcampClass[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [pageContent, setPageContent] = useState<PageContent[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [announcementForm, setAnnouncementForm] = useState({ message: "", type: "warning" });
  const [loading, setLoading] = useState(true);
  const [editingClass, setEditingClass] = useState<BootcampClass | null>(null);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [selectedClassForAssignment, setSelectedClassForAssignment] = useState<string>("");
  const [editingContent, setEditingContent] = useState<PageContent | null>(null);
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
    lp_reward: 1000,
    thumbnail_url: "",
    is_published: false,
  });

  const [assignmentForm, setAssignmentForm] = useState({
    title: "",
    description: "",
    assignment_type: "quiz" as "quiz" | "task" | "project",
    is_compulsory: false,
    passing_score: 70,
    max_attempts: 3,
    questions: "[]",
  });

  const [contentJson, setContentJson] = useState("");

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    setLoading(true);
    await Promise.all([fetchClasses(), fetchAssignments(), fetchPageContent(), fetchAnnouncements()]);
    setLoading(false);
  };

  const fetchClasses = async () => {
    try {
      const { data, error } = await supabase
        .from("bootcamp_classes")
        .select("*")
        .order("scheduled_date", { ascending: true });
      if (error) throw error;
      setClasses(data || []);
    } catch (error: any) {
      toast({ title: "Error", description: "Failed to load classes", variant: "destructive" });
    }
  };

  const fetchAssignments = async () => {
    try {
      const { data, error } = await supabase
        .from("bootcamp_assignments" as any)
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      setAssignments((data as any) || []);
    } catch (error: any) {
      console.error("Error fetching assignments:", error);
    }
  };

  const fetchPageContent = async () => {
    try {
      const { data, error } = await supabase
        .from("bootcamp_page_content" as any)
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      setPageContent((data as any) || []);
    } catch (error: any) {
      console.error("Error fetching page content:", error);
    }
  };
  const fetchAnnouncements = async () => {
    try {
      const { data, error } = await supabase
        .from("bootcamp_announcements" as any)
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setAnnouncements((data as any) || []);
    } catch (error: any) {
      console.error("Error fetching announcements:", error);
    }
  };

  const handleAddAnnouncement = async () => {
    if (!announcementForm.message.trim()) {
      toast({ title: "Error", description: "Message is required", variant: "destructive" });
      return;
    }
    try {
      const { error } = await (supabase.from("bootcamp_announcements" as any) as any).insert([{
        message: announcementForm.message,
        type: announcementForm.type,
      }]);
      if (error) throw error;
      toast({ title: "✅ Announcement Added" });
      setAnnouncementForm({ message: "", type: "warning" });
      fetchAnnouncements();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleToggleAnnouncement = async (a: Announcement) => {
    try {
      const { error } = await (supabase.from("bootcamp_announcements" as any) as any).update({ is_active: !a.is_active }).eq("id", a.id);
      if (error) throw error;
      fetchAnnouncements();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!confirm("Delete this announcement?")) return;
    try {
      const { error } = await (supabase.from("bootcamp_announcements" as any) as any).delete().eq("id", id);
      if (error) throw error;
      toast({ title: "✅ Announcement Deleted" });
      fetchAnnouncements();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };


  const resetForm = () => {
    setFormData({
      title: "", description: "", video_url: "", video_duration: 0, scheduled_date: "",
      instructor_name: "", category: "", difficulty: "beginner", xp_reward: 10,
      lp_reward: 1000, thumbnail_url: "", is_published: false,
    });
    setEditingClass(null);
  };

  const handleSaveClass = async () => {
    try {
      const payload = {
        ...formData,
        scheduled_date: new Date(formData.scheduled_date).toISOString(),
      };

      if (editingClass) {
        const { error } = await supabase.from("bootcamp_classes").update(payload).eq("id", editingClass.id);
        if (error) throw error;
        toast({ title: "✅ Class Updated" });
      } else {
        const { error } = await supabase.from("bootcamp_classes").insert([payload]);
        if (error) throw error;
        toast({ title: "✅ Class Added", description: `${formData.title} added.` });
      }
      resetForm();
      fetchClasses();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleDeleteClass = async (id: string) => {
    if (!confirm("Delete this class?")) return;
    try {
      const { error } = await supabase.from("bootcamp_classes").delete().eq("id", id);
      if (error) throw error;
      toast({ title: "✅ Class Deleted" });
      fetchClasses();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleTogglePublish = async (c: BootcampClass) => {
    try {
      const { error } = await supabase.from("bootcamp_classes").update({ is_published: !c.is_published }).eq("id", c.id);
      if (error) throw error;
      toast({ title: c.is_published ? "📝 Unpublished" : "🚀 Published" });
      fetchClasses();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const startEditClass = (c: BootcampClass) => {
    setEditingClass(c);
    setFormData({
      title: c.title, description: c.description || "", video_url: c.video_url,
      video_duration: c.video_duration || 0,
      scheduled_date: new Date(c.scheduled_date).toISOString().split("T")[0],
      instructor_name: c.instructor_name || "", category: c.category || "",
      difficulty: (c.difficulty as any) || "beginner", xp_reward: c.xp_reward,
      lp_reward: c.lp_reward || 1000, thumbnail_url: c.thumbnail_url || "",
      is_published: c.is_published,
    });
  };

  // ─── ASSIGNMENT MANAGEMENT ───
  const resetAssignmentForm = () => {
    setAssignmentForm({ title: "", description: "", assignment_type: "quiz", is_compulsory: false, passing_score: 70, max_attempts: 3, questions: "[]" });
    setEditingAssignment(null);
  };

  const handleSaveAssignment = async () => {
    if (!selectedClassForAssignment) {
      toast({ title: "Error", description: "Select a class first", variant: "destructive" });
      return;
    }

    try {
      let parsedQuestions: any[];
      try {
        parsedQuestions = JSON.parse(assignmentForm.questions);
      } catch {
        toast({ title: "Error", description: "Invalid JSON for questions", variant: "destructive" });
        return;
      }

      const payload = {
        class_id: selectedClassForAssignment,
        title: assignmentForm.title,
        description: assignmentForm.description,
        assignment_type: assignmentForm.assignment_type,
        is_compulsory: assignmentForm.is_compulsory,
        passing_score: assignmentForm.passing_score,
        max_attempts: assignmentForm.max_attempts,
        questions: parsedQuestions,
      };

      if (editingAssignment) {
        const { error } = await supabase.from("bootcamp_assignments" as any).update(payload).eq("id", editingAssignment.id);
        if (error) throw error;
        toast({ title: "✅ Assignment Updated" });
      } else {
        const { error } = await supabase.from("bootcamp_assignments" as any).insert([payload]);
        if (error) throw error;
        toast({ title: "✅ Assignment Added" });
      }
      resetAssignmentForm();
      fetchAssignments();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    if (!confirm("Delete this assignment?")) return;
    try {
      const { error } = await supabase.from("bootcamp_assignments" as any).delete().eq("id", id);
      if (error) throw error;
      toast({ title: "✅ Assignment Deleted" });
      fetchAssignments();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const startEditAssignment = (a: Assignment) => {
    setEditingAssignment(a);
    setSelectedClassForAssignment(a.class_id);
    setAssignmentForm({
      title: a.title, description: a.description || "",
      assignment_type: a.assignment_type as any, is_compulsory: a.is_compulsory,
      passing_score: a.passing_score, max_attempts: a.max_attempts,
      questions: JSON.stringify(a.questions, null, 2),
    });
  };

  // ─── PAGE CONTENT MANAGEMENT ───
  const startEditContent = (c: PageContent) => {
    setEditingContent(c);
    setContentJson(JSON.stringify(c.content, null, 2));
  };

  const handleSaveContent = async () => {
    if (!editingContent) return;
    try {
      let parsed: any;
      try {
        parsed = JSON.parse(contentJson);
      } catch {
        toast({ title: "Error", description: "Invalid JSON", variant: "destructive" });
        return;
      }

      const { error } = await supabase
        .from("bootcamp_page_content" as any)
        .update({ content: parsed, updated_at: new Date().toISOString() })
        .eq("id", editingContent.id);
      if (error) throw error;
      toast({ title: "✅ Content Updated", description: `${editingContent.section_label} saved.` });
      setEditingContent(null);
      fetchPageContent();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleToggleContentActive = async (c: PageContent) => {
    try {
      const { error } = await supabase
        .from("bootcamp_page_content" as any)
        .update({ is_active: !c.is_active })
        .eq("id", c.id);
      if (error) throw error;
      fetchPageContent();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading bootcamp admin...</div>;
  }

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="classes">Classes</TabsTrigger>
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          <TabsTrigger value="submissions">Submissions</TabsTrigger>
          <TabsTrigger value="announcements">Announcements</TabsTrigger>
          <TabsTrigger value="content">Page Content</TabsTrigger>
          <TabsTrigger value="participants">Participants</TabsTrigger>
        </TabsList>

        {/* ═══ CLASSES TAB ═══ */}
        <TabsContent value="classes" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{editingClass ? "Edit Class" : "Add New Class"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Title</Label>
                  <Input value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} placeholder="Introduction to NFTs" />
                </div>
                <div>
                  <Label>Instructor</Label>
                  <Input value={formData.instructor_name} onChange={(e) => setFormData({ ...formData, instructor_name: e.target.value })} placeholder="John Doe" />
                </div>
              </div>
              <div>
                <Label>Description</Label>
                <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Learn the basics..." />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Video URL</Label>
                  <Input value={formData.video_url} onChange={(e) => setFormData({ ...formData, video_url: e.target.value })} placeholder="https://youtube.com/..." />
                </div>
                <div>
                  <Label>Thumbnail URL</Label>
                  <Input value={formData.thumbnail_url} onChange={(e) => setFormData({ ...formData, thumbnail_url: e.target.value })} placeholder="https://..." />
                </div>
              </div>
              <div className="grid grid-cols-5 gap-4">
                <div>
                  <Label>Date</Label>
                  <Input type="date" value={formData.scheduled_date} onChange={(e) => setFormData({ ...formData, scheduled_date: e.target.value })} />
                </div>
                <div>
                  <Label>Duration (min)</Label>
                  <Input type="number" value={formData.video_duration} onChange={(e) => setFormData({ ...formData, video_duration: parseInt(e.target.value) })} />
                </div>
                <div>
                  <Label>XP Reward</Label>
                  <Input type="number" value={formData.xp_reward} onChange={(e) => setFormData({ ...formData, xp_reward: parseInt(e.target.value) })} />
                </div>
                <div>
                  <Label>LP Reward</Label>
                  <Input type="number" value={formData.lp_reward} onChange={(e) => setFormData({ ...formData, lp_reward: parseInt(e.target.value) })} />
                </div>
                <div>
                  <Label>Difficulty</Label>
                  <Select value={formData.difficulty} onValueChange={(v: any) => setFormData({ ...formData, difficulty: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex gap-2">
                <Button onClick={handleSaveClass} className="flex-1">
                  <Plus className="w-4 h-4 mr-2" />
                  {editingClass ? "Update Class" : "Add Class"}
                </Button>
                {editingClass && <Button onClick={resetForm} variant="outline">Cancel</Button>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Manage Classes ({classes.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {classes.map((c) => (
                  <div key={c.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex-1">
                      <h3 className="font-semibold">{c.title}</h3>
                      <p className="text-sm text-muted-foreground">
                        {new Date(c.scheduled_date).toLocaleDateString()} • {c.instructor_name} • {c.lp_reward || 1000} LP
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant={c.is_published ? "default" : "outline"} onClick={() => handleTogglePublish(c)}>
                        {c.is_published ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => startEditClass(c)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => handleDeleteClass(c.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══ ASSIGNMENTS TAB ═══ */}
        <TabsContent value="assignments" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5" />
                {editingAssignment ? "Edit Assignment" : "Add Assignment"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Class</Label>
                <Select value={selectedClassForAssignment} onValueChange={setSelectedClassForAssignment}>
                  <SelectTrigger><SelectValue placeholder="Select a class..." /></SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Title</Label>
                  <Input value={assignmentForm.title} onChange={(e) => setAssignmentForm({ ...assignmentForm, title: e.target.value })} placeholder="Quiz: NFT Basics" />
                </div>
                <div>
                  <Label>Type</Label>
                  <Select value={assignmentForm.assignment_type} onValueChange={(v: any) => setAssignmentForm({ ...assignmentForm, assignment_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="quiz">Quiz</SelectItem>
                      <SelectItem value="task">Task</SelectItem>
                      <SelectItem value="project">Project</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Description</Label>
                <Textarea value={assignmentForm.description} onChange={(e) => setAssignmentForm({ ...assignmentForm, description: e.target.value })} placeholder="Answer these questions..." />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Passing Score (%)</Label>
                  <Input type="number" value={assignmentForm.passing_score} onChange={(e) => setAssignmentForm({ ...assignmentForm, passing_score: parseInt(e.target.value) })} />
                </div>
                <div>
                  <Label>Max Attempts</Label>
                  <Input type="number" value={assignmentForm.max_attempts} onChange={(e) => setAssignmentForm({ ...assignmentForm, max_attempts: parseInt(e.target.value) })} />
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex items-center gap-2 pb-2">
                    <Switch checked={assignmentForm.is_compulsory} onCheckedChange={(v) => setAssignmentForm({ ...assignmentForm, is_compulsory: v })} />
                    <Label className="text-sm">Compulsory (must pass to proceed)</Label>
                  </div>
                </div>
              </div>
              <div>
                <Label>Questions (JSON)</Label>
                <Textarea className="font-mono text-xs min-h-[120px]" value={assignmentForm.questions} onChange={(e) => setAssignmentForm({ ...assignmentForm, questions: e.target.value })} placeholder='[{"question": "What is NFT?", "options": ["A","B","C","D"], "correct": 0}]' />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleSaveAssignment} className="flex-1">
                  <Plus className="w-4 h-4 mr-2" />
                  {editingAssignment ? "Update Assignment" : "Add Assignment"}
                </Button>
                {editingAssignment && <Button onClick={resetAssignmentForm} variant="outline">Cancel</Button>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>All Assignments ({assignments.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {assignments.length === 0 && <p className="text-muted-foreground text-center py-4">No assignments yet. Add one above.</p>}
                {assignments.map((a) => {
                  const parentClass = classes.find(c => c.id === a.class_id);
                  return (
                    <div key={a.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold">{a.title}</h3>
                          {a.is_compulsory && <Badge variant="destructive" className="text-[10px]">Compulsory</Badge>}
                          <Badge variant="secondary" className="text-[10px]">{a.assignment_type}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Class: {parentClass?.title || 'Unknown'} • Pass: {a.passing_score}% • {a.max_attempts} attempts
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => startEditAssignment(a)}>
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => handleDeleteAssignment(a.id)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══ PAGE CONTENT TAB ═══ */}
        <TabsContent value="content" className="space-y-6">
          {editingContent ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Editing: {editingContent.section_label}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>Content (JSON)</Label>
                  <Textarea
                    className="font-mono text-xs min-h-[300px]"
                    value={contentJson}
                    onChange={(e) => setContentJson(e.target.value)}
                  />
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleSaveContent} className="flex-1">
                    <Save className="w-4 h-4 mr-2" />
                    Save Changes
                  </Button>
                  <Button onClick={() => setEditingContent(null)} variant="outline">Cancel</Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Bootcamp Page Sections</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {pageContent.map((c) => (
                    <div key={c.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold">{c.section_label}</h3>
                          <Badge variant="secondary" className="text-[10px]">{c.section_key}</Badge>
                          {!c.is_active && <Badge variant="outline" className="text-[10px] text-orange-400">Hidden</Badge>}
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {JSON.stringify(c.content).slice(0, 80)}...
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant={c.is_active ? "default" : "outline"} onClick={() => handleToggleContentActive(c)}>
                          {c.is_active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => startEditContent(c)}>
                          <Edit className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ═══ SUBMISSIONS TAB ═══ */}
        <TabsContent value="submissions" className="space-y-6">
          <AdminBootcampSubmissions />
        </TabsContent>

        {/* ═══ ANNOUNCEMENTS TAB ═══ */}
        <TabsContent value="announcements" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Megaphone className="w-5 h-5" />
                Add Announcement
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Message</Label>
                <Input
                  value={announcementForm.message}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, message: e.target.value })}
                  placeholder="Important: Classes will be paused this weekend..."
                />
              </div>
              <div>
                <Label>Type</Label>
                <Select value={announcementForm.type} onValueChange={(v) => setAnnouncementForm({ ...announcementForm, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="warning">⚠️ Warning</SelectItem>
                    <SelectItem value="info">ℹ️ Info</SelectItem>
                    <SelectItem value="success">✅ Success</SelectItem>
                    <SelectItem value="error">❌ Error</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleAddAnnouncement} className="w-full">
                <Plus className="w-4 h-4 mr-2" />
                Add Announcement
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Active Announcements ({announcements.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {announcements.length === 0 && <p className="text-muted-foreground text-center py-4">No announcements yet.</p>}
                {announcements.map((a) => (
                  <div key={a.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <Badge variant={a.is_active ? "default" : "outline"} className="text-[10px]">
                          {a.type}
                        </Badge>
                        {!a.is_active && <Badge variant="outline" className="text-[10px] text-muted-foreground">Hidden</Badge>}
                      </div>
                      <p className="text-sm mt-1">{a.message}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{new Date(a.created_at).toLocaleString()}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant={a.is_active ? "default" : "outline"} onClick={() => handleToggleAnnouncement(a)}>
                        {a.is_active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => handleDeleteAnnouncement(a.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══ PARTICIPANTS TAB ═══ */}
        <TabsContent value="participants">
          <AdminBootcampSignups />
        </TabsContent>
      </Tabs>
    </div>
  );
}
