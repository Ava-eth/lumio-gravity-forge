import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useWallet";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  Image as ImageIcon,
  ExternalLink,
  RefreshCw,
  Filter,
  User,
  Calendar,
} from "lucide-react";

interface SubmissionWithAssignment {
  id: string;
  assignment_id: string;
  user_address: string;
  file_urls: string[];
  notes: string | null;
  review_status: string;
  review_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  submitted_at: string;
  score: number | null;
  attempt_number: number;
  assignment_title?: string;
  class_title?: string;
}

export default function AdminBootcampSubmissions() {
  const { toast } = useToast();
  const { address } = useWallet();
  const [submissions, setSubmissions] = useState<SubmissionWithAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSubmissions();
  }, [statusFilter]);

  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      // Fetch submissions
      let query = supabase
        .from("bootcamp_assignment_submissions" as any)
        .select("*")
        .order("submitted_at", { ascending: false });

      if (statusFilter !== "all") {
        query = query.eq("review_status", statusFilter);
      }

      const { data: subs, error: subsError } = await query;
      if (subsError) throw subsError;

      // Fetch assignments to get titles
      const { data: assignments } = await supabase
        .from("bootcamp_assignments" as any)
        .select("id, title, class_id");

      // Fetch classes to get titles
      const { data: classes } = await supabase
        .from("bootcamp_classes" as any)
        .select("id, title");

      const assignmentMap = new Map((assignments as any[] || []).map((a: any) => [a.id, a]));
      const classMap = new Map((classes as any[] || []).map((c: any) => [c.id, c.title]));

      const enriched = ((subs as any[]) || []).map((sub: any) => {
        const assignment = assignmentMap.get(sub.assignment_id) as any;
        return {
          ...sub,
          assignment_title: assignment?.title || "Unknown",
          class_title: assignment ? classMap.get(assignment.class_id) || "Unknown" : "Unknown",
        };
      });

      setSubmissions(enriched);
    } catch (err: any) {
      console.error("Error fetching submissions:", err);
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (submissionId: string, status: "approved" | "rejected") => {
    if (!address) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("bootcamp_assignment_submissions" as any)
        .update({
          review_status: status,
          review_notes: reviewNotes.trim() || null,
          reviewed_by: address.toLowerCase(),
          reviewed_at: new Date().toISOString(),
          passed: status === "approved",
          score: status === "approved" ? 100 : 0,
        })
        .eq("id", submissionId);

      if (error) throw error;

      toast({ title: `✅ Submission ${status}` });
      setReviewingId(null);
      setReviewNotes("");
      fetchSubmissions();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/20"><CheckCircle2 className="h-3 w-3 mr-1" />Approved</Badge>;
      case "rejected":
        return <Badge className="bg-red-500/10 text-red-500 border-red-500/20"><XCircle className="h-3 w-3 mr-1" />Rejected</Badge>;
      default:
        return <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
    }
  };

  const isImage = (url: string) => /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(url);

  const truncateAddress = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;

  return (
    <div className="space-y-4">
      {/* Header & Filters */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
          <Badge variant="secondary">{submissions.length} submissions</Badge>
        </div>
        <Button variant="outline" size="sm" onClick={fetchSubmissions}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-32 bg-muted/50 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : submissions.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No {statusFilter !== "all" ? statusFilter : ""} submissions found</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {submissions.map((sub) => (
            <Card key={sub.id} className="border-border/50">
              <CardContent className="pt-4 space-y-3">
                {/* Header row */}
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <p className="font-semibold text-sm">{sub.assignment_title}</p>
                    <p className="text-xs text-muted-foreground">Class: {sub.class_title}</p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {truncateAddress(sub.user_address)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(sub.submitted_at).toLocaleString()}
                      </span>
                      <span>Attempt #{sub.attempt_number}</span>
                    </div>
                  </div>
                  {getStatusBadge(sub.review_status)}
                </div>

                {/* Notes */}
                {sub.notes && (
                  <div className="p-2 rounded bg-muted/30 border border-border/30">
                    <p className="text-xs font-medium text-muted-foreground mb-1">Student Notes:</p>
                    <p className="text-sm">{sub.notes}</p>
                  </div>
                )}

                {/* Files */}
                {sub.file_urls && sub.file_urls.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">Attached Files:</p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {sub.file_urls.map((url, i) => (
                        <a
                          key={i}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group"
                        >
                          {isImage(url) ? (
                            <div className="relative rounded-lg overflow-hidden border border-border/50 aspect-square bg-muted/50">
                              <img
                                src={url}
                                alt={`Submission file ${i + 1}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                                <ExternalLink className="h-4 w-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 p-2 rounded-lg border border-border/50 bg-muted/30 hover:bg-muted/50 transition-colors">
                              <FileText className="h-4 w-4 text-primary shrink-0" />
                              <span className="text-xs truncate">File {i + 1}</span>
                              <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                            </div>
                          )}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Previous review feedback */}
                {sub.review_notes && sub.review_status !== "pending" && (
                  <div className="p-2 rounded bg-muted/30 border border-border/30">
                    <p className="text-xs font-medium text-muted-foreground mb-1">
                      Review Feedback ({sub.reviewed_by ? truncateAddress(sub.reviewed_by) : "Admin"}):
                    </p>
                    <p className="text-sm">{sub.review_notes}</p>
                  </div>
                )}

                {/* Review actions */}
                {sub.review_status === "pending" && (
                  <>
                    {reviewingId === sub.id ? (
                      <div className="space-y-2 p-3 rounded-lg border border-primary/20 bg-primary/5">
                        <Textarea
                          placeholder="Add feedback notes (optional)..."
                          value={reviewNotes}
                          onChange={(e) => setReviewNotes(e.target.value)}
                          className="min-h-[60px] resize-none"
                          maxLength={500}
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => handleReview(sub.id, "approved")}
                            disabled={saving}
                            className="bg-green-600 hover:bg-green-700"
                          >
                            <CheckCircle2 className="h-4 w-4 mr-1" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleReview(sub.id, "rejected")}
                            disabled={saving}
                          >
                            <XCircle className="h-4 w-4 mr-1" />
                            Reject
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => { setReviewingId(null); setReviewNotes(""); }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setReviewingId(sub.id)}
                        className="w-full"
                      >
                        Review Submission
                      </Button>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
