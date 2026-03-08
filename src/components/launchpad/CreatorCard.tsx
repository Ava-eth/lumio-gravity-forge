/**
 * CreatorCard — Displays creator info with inline edit for Galxe-verified owners
 */
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { InfoTip } from "@/components/ui/info-tip";
import { cn } from "@/lib/utils";
import { Copy, CircleCheckBig, Pencil, Check, X, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface CreatorCardProps {
  project: {
    id: string;
    creator_name: string | null;
    creator_avatar_url: string | null;
    creator_wallet: string;
    reputation_score: number | null;
  };
  galxeVerified: boolean;
  isOwner: boolean;
  copyToClipboard: (text: string) => void;
  onUpdate: () => void;
}

export default function CreatorCard({ project, galxeVerified, isOwner, copyToClipboard, onUpdate }: CreatorCardProps) {
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(project.creator_name || "");
  const [editAvatar, setEditAvatar] = useState(project.creator_avatar_url || "");
  const [saving, setSaving] = useState(false);

  const repScore = project.reputation_score ?? 50;
  const canEdit = isOwner && galxeVerified;

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("launchpad_projects")
        .update({
          creator_name: editName || null,
          creator_avatar_url: editAvatar || null,
        } as any)
        .eq("id", project.id);

      if (error) throw error;
      toast.success("Creator info updated");
      setEditing(false);
      onUpdate();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Creator</CardTitle>
          {canEdit && !editing && (
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => setEditing(true)}>
              <Pencil className="h-3 w-3" /> Edit
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {editing ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Project / Creator Name</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Your project name"
                maxLength={50}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Avatar URL</label>
              <Input
                value={editAvatar}
                onChange={(e) => setEditAvatar(e.target.value)}
                placeholder="https://example.com/avatar.png"
              />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Check className="h-3 w-3 mr-1" />}
                Save
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEditing(false)} disabled={saving}>
                <X className="h-3 w-3 mr-1" /> Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <Avatar className="h-12 w-12">
              <AvatarImage src={project.creator_avatar_url || undefined} />
              <AvatarFallback>
                {project.creator_name?.slice(0, 2) || project.creator_wallet.slice(2, 4)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <p className="font-semibold">{project.creator_name || "Anonymous"}</p>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <code className="bg-muted px-2 py-0.5 rounded text-xs">
                  {project.creator_wallet.slice(0, 6)}...{project.creator_wallet.slice(-4)}
                </code>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0"
                  onClick={() => copyToClipboard(project.creator_wallet)}
                >
                  <Copy className="h-3 w-3" />
                </Button>
              </div>
            </div>
            <div className="text-right">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground flex items-center gap-1">
                  Rep Score
                  <InfoTip>Reputation score based on past project success, liquidity management, and community trust.</InfoTip>
                </span>
                <Badge variant="outline" className={cn(
                  repScore >= 80 ? "text-green-500" :
                  repScore >= 50 ? "text-yellow-500" : "text-red-500"
                )}>
                  {repScore}/100
                </Badge>
              </div>
              {galxeVerified && (
                <Badge className="mt-1 bg-purple-500/20 text-purple-400 border-purple-500/30">
                  <CircleCheckBig className="h-3 w-3 mr-1" />
                  Galxe KYC Verified
                </Badge>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
