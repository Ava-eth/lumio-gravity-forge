import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowUp, ArrowDown, Star, Save, RefreshCw, CheckCircle2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface CreatorPriority {
  id: string;
  wallet_address: string;
  display_name: string | null;
  creator_profile_priority: number;
  galxe_passport_verified: boolean;
  collections_deployed: number;
  created_at: string;
}

export function CreatorPriorityManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState<string | null>(null);
  const [priorityEdits, setPriorityEdits] = useState<Record<string, number>>({});

  // Fetch all creators with collections
  const { data: creators, isLoading, refetch } = useQuery({
    queryKey: ['admin-creator-priorities'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('users')
        .select('id, wallet_address, display_name, creator_profile_priority, galxe_passport_verified, collections_deployed, created_at')
        .gt('collections_deployed', 0) // Only show users who have deployed collections
        .order('creator_profile_priority', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      return (data || []) as CreatorPriority[];
    },
  });

  const updatePriority = async (creatorId: string, newPriority: number) => {
    setSaving(creatorId);
    try {
      const { error } = await supabase
        .from('users')
        .update({ creator_profile_priority: newPriority })
        .eq('id', creatorId);

      if (error) throw error;

      toast({
        title: "Priority Updated",
        description: `Creator priority set to ${newPriority}`,
      });

      // Clear local edit
      const { [creatorId]: _, ...rest } = priorityEdits;
      setPriorityEdits(rest);

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['admin-creator-priorities'] });
      queryClient.invalidateQueries({ queryKey: ['verified-creators'] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSaving(null);
    }
  };

  const quickSetPriority = async (creatorId: string, priority: number) => {
    await updatePriority(creatorId, priority);
  };

  const handlePriorityChange = (creatorId: string, value: string) => {
    const numValue = parseInt(value) || 0;
    setPriorityEdits({ ...priorityEdits, [creatorId]: numValue });
  };

  const savePriorityEdit = (creatorId: string) => {
    const newPriority = priorityEdits[creatorId];
    if (newPriority !== undefined) {
      updatePriority(creatorId, newPriority);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Creator Display Priority</CardTitle>
          <CardDescription>Loading creators...</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Creator Display Priority</CardTitle>
            <CardDescription>
              Control the order creators appear on the Creators page. Higher priority = appears first.
              <br />
              <strong>Recommended:</strong> Lumio Official: 1000+, Featured: 100-999, Community: 0-99
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Creator</TableHead>
              <TableHead>Collections</TableHead>
              <TableHead className="w-[120px]">Current Priority</TableHead>
              <TableHead className="w-[200px]">Set Priority</TableHead>
              <TableHead className="w-[200px]">Quick Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {creators?.map((creator) => {
              const editValue = priorityEdits[creator.id];
              const hasEdit = editValue !== undefined;

              return (
                <TableRow key={creator.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <div className="font-medium flex items-center gap-2">
                        {creator.display_name || 'Anonymous'}
                        {creator.galxe_passport_verified && (
                          <Badge variant="secondary" className="text-xs">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Verified
                          </Badge>
                        )}
                      </div>
                      <code className="text-xs text-muted-foreground">
                        {creator.wallet_address.slice(0, 10)}...{creator.wallet_address.slice(-8)}
                      </code>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {creator.collections_deployed} {creator.collections_deployed === 1 ? 'collection' : 'collections'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge 
                      variant={creator.creator_profile_priority >= 1000 ? "default" : creator.creator_profile_priority >= 100 ? "secondary" : "outline"}
                    >
                      {creator.creator_profile_priority}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        value={hasEdit ? editValue : creator.creator_profile_priority}
                        onChange={(e) => handlePriorityChange(creator.id, e.target.value)}
                        className="w-24"
                        disabled={saving === creator.id}
                      />
                      <Button
                        size="sm"
                        onClick={() => savePriorityEdit(creator.id)}
                        disabled={!hasEdit || saving === creator.id}
                      >
                        <Save className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => quickSetPriority(creator.id, 1000)}
                        disabled={saving === creator.id}
                        title="Set as Lumio Official Creator (1000)"
                      >
                        <ArrowUp className="h-4 w-4" />
                        Official
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => quickSetPriority(creator.id, 100)}
                        disabled={saving === creator.id}
                        title="Set as Featured Creator (100)"
                      >
                        Featured
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => quickSetPriority(creator.id, 0)}
                        disabled={saving === creator.id}
                        title="Set as Community Creator (0)"
                      >
                        <ArrowDown className="h-4 w-4" />
                        Reset
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {!creators?.length && (
          <div className="text-center py-8 text-muted-foreground">
            No creators with deployed collections found
          </div>
        )}
      </CardContent>
    </Card>
  );
}
