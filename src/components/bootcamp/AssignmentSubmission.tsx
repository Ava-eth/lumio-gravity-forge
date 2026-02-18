import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useWallet";
import { cn } from "@/lib/utils";
import {
  Upload,
  FileText,
  Image as ImageIcon,
  X,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  Send,
  Paperclip,
} from "lucide-react";

interface Assignment {
  id: string;
  class_id: string;
  title: string;
  description?: string;
  assignment_type: string;
  is_compulsory: boolean;
  passing_score: number;
  max_attempts: number;
}

interface Submission {
  id: string;
  assignment_id: string;
  user_address: string;
  file_urls: string[];
  notes: string | null;
  review_status: string;
  review_notes: string | null;
  submitted_at: string;
  score: number | null;
}

interface AssignmentSubmissionProps {
  classId: string;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export default function AssignmentSubmission({ classId }: AssignmentSubmissionProps) {
  const { address } = useWallet();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);

  useEffect(() => {
    fetchAssignments();
    if (address) fetchSubmissions();
  }, [classId, address]);

  const fetchAssignments = async () => {
    try {
      const { data, error } = await supabase
        .from("bootcamp_assignments" as any)
        .select("*")
        .eq("class_id", classId)
        .eq("is_active", true)
        .order("sort_order", { ascending: true });
      if (error) throw error;
      setAssignments((data as any) || []);
    } catch (err) {
      console.error("Error fetching assignments:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubmissions = async () => {
    if (!address) return;
    try {
      const { data, error } = await supabase
        .from("bootcamp_assignment_submissions" as any)
        .select("*")
        .eq("user_address", address.toLowerCase())
        .order("submitted_at", { ascending: false });
      if (error) throw error;
      setSubmissions((data as any) || []);
    } catch (err) {
      console.error("Error fetching submissions:", err);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const maxSize = 20 * 1024 * 1024; // 20MB
    const validFiles = files.filter(f => {
      if (f.size > maxSize) {
        toast({ title: "File too large", description: `${f.name} exceeds 20MB limit`, variant: "destructive" });
        return false;
      }
      return true;
    });
    setSelectedFiles(prev => [...prev, ...validFiles].slice(0, 5)); // Max 5 files
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const removeUploadedUrl = (index: number) => {
    setUploadedUrls(prev => prev.filter((_, i) => i !== index));
  };

  const uploadFiles = async (): Promise<string[]> => {
    if (selectedFiles.length === 0) return [];
    setUploadingFiles(true);
    const urls: string[] = [];

    for (const file of selectedFiles) {
      const ext = file.name.split(".").pop();
      const filePath = `${address?.toLowerCase()}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

      const { error } = await supabase.storage
        .from("bootcamp-submissions")
        .upload(filePath, file);

      if (error) {
        console.error("Upload error:", error);
        toast({ title: "Upload failed", description: error.message, variant: "destructive" });
        continue;
      }

      const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/bootcamp-submissions/${filePath}`;
      urls.push(publicUrl);
    }

    setUploadingFiles(false);
    return urls;
  };

  const handleSubmit = async (assignmentId: string) => {
    if (!address) {
      toast({ title: "Connect wallet", description: "Please connect your wallet first", variant: "destructive" });
      return;
    }

    if (selectedFiles.length === 0 && !notes.trim()) {
      toast({ title: "Empty submission", description: "Please attach files or add notes", variant: "destructive" });
      return;
    }

    try {
      setSubmitting(true);

      // Upload files
      const fileUrls = await uploadFiles();
      const allUrls = [...uploadedUrls, ...fileUrls];

      // Get attempt number
      const existingSubs = submissions.filter(s => s.assignment_id === assignmentId);
      const attemptNumber = existingSubs.length + 1;

      const { error } = await supabase
        .from("bootcamp_assignment_submissions" as any)
        .insert({
          assignment_id: assignmentId,
          user_address: address.toLowerCase(),
          file_urls: allUrls,
          notes: notes.trim() || null,
          review_status: "pending",
          attempt_number: attemptNumber,
          answers: null,
          score: null,
          passed: false,
        });

      if (error) throw error;

      toast({ title: "✅ Submission sent!", description: "Your assignment has been submitted for review." });
      setSelectedAssignment(null);
      setNotes("");
      setSelectedFiles([]);
      setUploadedUrls([]);
      fetchSubmissions();
    } catch (err: any) {
      console.error("Submission error:", err);
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const getSubmissionForAssignment = (assignmentId: string) => {
    return submissions.filter(s => s.assignment_id === assignmentId);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/20"><CheckCircle2 className="h-3 w-3 mr-1" />Approved</Badge>;
      case "rejected":
        return <Badge className="bg-red-500/10 text-red-500 border-red-500/20"><XCircle className="h-3 w-3 mr-1" />Rejected</Badge>;
      default:
        return <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20"><Clock className="h-3 w-3 mr-1" />Pending Review</Badge>;
    }
  };

  const isImage = (url: string) => /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(url);

  if (loading) return <div className="text-sm text-muted-foreground py-4">Loading assignments...</div>;
  if (assignments.length === 0) return null;

  return (
    <div className="space-y-4 mt-6">
      <h3 className="text-lg font-semibold flex items-center gap-2">
        <FileText className="h-5 w-5 text-primary" />
        Assignments
      </h3>

      {assignments.map((assignment) => {
        const subs = getSubmissionForAssignment(assignment.id);
        const latestSub = subs[0];
        const isExpanded = selectedAssignment === assignment.id;
        const canSubmit = !latestSub || latestSub.review_status === "rejected";
        const maxReached = assignment.max_attempts && subs.length >= assignment.max_attempts;

        return (
          <Card key={assignment.id} className="border-border/50 bg-card/50 backdrop-blur-sm">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-base">{assignment.title}</CardTitle>
                  {assignment.description && (
                    <p className="text-sm text-muted-foreground mt-1">{assignment.description}</p>
                  )}
                  <div className="flex gap-2 mt-2">
                    <Badge variant="secondary" className="text-xs">{assignment.assignment_type}</Badge>
                    {assignment.is_compulsory && (
                      <Badge variant="secondary" className="text-xs bg-red-500/10 text-red-400">Required</Badge>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  {latestSub && getStatusBadge(latestSub.review_status)}
                  {subs.length > 0 && (
                    <span className="text-xs text-muted-foreground">
                      {subs.length} attempt{subs.length > 1 ? "s" : ""}
                      {assignment.max_attempts ? ` / ${assignment.max_attempts} max` : ""}
                    </span>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {/* Previous submissions */}
              {subs.length > 0 && (
                <div className="space-y-2">
                  {subs.map((sub) => (
                    <div key={sub.id} className="p-3 rounded-lg border border-border/50 bg-muted/30 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">
                          Submitted {new Date(sub.submitted_at).toLocaleDateString()}
                        </span>
                        {getStatusBadge(sub.review_status)}
                      </div>
                      {sub.notes && <p className="text-sm">{sub.notes}</p>}
                      {sub.file_urls && sub.file_urls.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {sub.file_urls.map((url, i) => (
                            <a
                              key={i}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-xs text-primary hover:underline bg-primary/10 px-2 py-1 rounded"
                            >
                              {isImage(url) ? <ImageIcon className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                              File {i + 1}
                            </a>
                          ))}
                        </div>
                      )}
                      {sub.review_notes && (
                        <div className="p-2 rounded bg-muted/50 border border-border/30">
                          <p className="text-xs font-medium text-muted-foreground mb-1">Admin Feedback:</p>
                          <p className="text-sm">{sub.review_notes}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Submit new */}
              {address && canSubmit && !maxReached && (
                <>
                  {!isExpanded ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedAssignment(assignment.id)}
                      className="w-full"
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      {subs.length > 0 ? "Resubmit" : "Submit Assignment"}
                    </Button>
                  ) : (
                    <div className="space-y-3 p-3 rounded-lg border border-primary/20 bg-primary/5">
                      <Textarea
                        placeholder="Add notes about your submission (optional)..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="min-h-[80px] resize-none"
                        maxLength={1000}
                      />

                      {/* File selection */}
                      <div>
                        <input
                          ref={fileInputRef}
                          type="file"
                          multiple
                          accept="image/*,.pdf,.doc,.docx,.zip,.txt,.md"
                          onChange={handleFileSelect}
                          className="hidden"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={selectedFiles.length >= 5}
                        >
                          <Paperclip className="h-4 w-4 mr-2" />
                          Attach Files ({selectedFiles.length}/5)
                        </Button>
                      </div>

                      {/* Selected files preview */}
                      {selectedFiles.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {selectedFiles.map((file, i) => (
                            <div
                              key={i}
                              className="flex items-center gap-2 bg-muted/50 px-2 py-1 rounded text-xs"
                            >
                              {file.type.startsWith("image/") ? (
                                <ImageIcon className="h-3 w-3 text-primary" />
                              ) : (
                                <FileText className="h-3 w-3 text-primary" />
                              )}
                              <span className="max-w-[120px] truncate">{file.name}</span>
                              <span className="text-muted-foreground">
                                ({(file.size / 1024).toFixed(0)}KB)
                              </span>
                              <button onClick={() => removeFile(i)} className="text-muted-foreground hover:text-foreground">
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleSubmit(assignment.id)}
                          disabled={submitting || uploadingFiles}
                          className="flex-1"
                        >
                          {submitting || uploadingFiles ? (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Send className="h-4 w-4 mr-2" />
                          )}
                          {uploadingFiles ? "Uploading..." : submitting ? "Submitting..." : "Submit"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedAssignment(null);
                            setNotes("");
                            setSelectedFiles([]);
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {maxReached && (
                <p className="text-xs text-muted-foreground text-center py-2">
                  Maximum attempts reached ({assignment.max_attempts})
                </p>
              )}

              {!address && (
                <p className="text-xs text-muted-foreground text-center py-2">
                  Connect your wallet to submit assignments
                </p>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
