import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Send } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Mail, MailOpen, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useAccount } from "wagmi";

export function MessagesCenter() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { address } = useAccount();
  const [selectedMessage, setSelectedMessage] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [replyMessage, setReplyMessage] = useState("");
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [userName, setUserName] = useState<string>("User");
  const [selectedCategory, setSelectedCategory] = useState("");

  // Fetch support tickets
  const { data: messages = [] } = useQuery({
    queryKey: ["admin-messages", statusFilter],
    queryFn: async () => {
      let query = supabase.from("support_tickets").select("*").order("created_at", { ascending: false });

      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter as any);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  // Update ticket status
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("support_tickets").update({ status: status as any }).eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-messages"] });
      toast({ title: "Message updated" });
      setSelectedMessage(null);
    },
    onError: () => {
      toast({ title: "Failed to update message", variant: "destructive" });
    },
  });

  const handleViewMessage = async (message: any) => {
    setSelectedMessage(message);
    setSelectedCategory(message.category || "general");

    // Fetch user's display name
    const { data: userData } = await supabase
      .from("users")
      .select("display_name")
      .eq("wallet_address", message.user_wallet)
      .maybeSingle();

    setUserName(userData?.display_name || "User");

    // Mark as open -> in_progress if it's still open
    if (message.status === "open") {
      updateStatusMutation.mutate({ id: message.id, status: "in_progress" });
    }

    // Fetch support messages for this ticket
    const { data } = await supabase
      .from("support_messages")
      .select("*")
      .eq("ticket_id", message.id)
      .order("created_at", { ascending: true });

    setChatMessages(data || []);
  };

  // Subscribe to support messages updates
  useEffect(() => {
    if (!selectedMessage) return;

    const channel = supabase
      .channel("admin-support")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "support_messages",
          filter: `ticket_id=eq.${selectedMessage.id}`,
        },
        (payload) => {
          const newMsg = payload.new as any;
          setChatMessages((prev) => [...prev, newMsg]);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedMessage]);

  const handleSendReply = async () => {
    if (!replyMessage.trim() || !selectedMessage || !address) return;

    try {
      const { error } = await supabase.from("support_messages").insert({
        ticket_id: selectedMessage.id,
        sender_wallet: address.toLowerCase(),
        message: replyMessage.trim(),
        is_admin: true,
      });

      if (error) throw error;

      setReplyMessage("");
      toast({ title: "Reply sent successfully" });

      // Update ticket last_admin_response_at
      await supabase
        .from("support_tickets")
        .update({ last_admin_response_at: new Date().toISOString() })
        .eq("id", selectedMessage.id);
    } catch (error) {
      console.error("Send reply error:", error);
      toast({
        title: "Failed to send reply",
        variant: "destructive",
      });
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "open":
        return <Mail className="h-4 w-4" />;
      case "in_progress":
        return <MailOpen className="h-4 w-4" />;
      case "resolved":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "closed":
        return <CheckCircle className="h-4 w-4" />;
      default:
        return <Mail className="h-4 w-4" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent":
        return "destructive";
      case "high":
        return "default";
      case "normal":
        return "secondary";
      case "low":
        return "outline";
      default:
        return "secondary";
    }
  };

  // Delete ticket mutation
  const deleteMessageMutation = useMutation({
    mutationFn: async (id: string) => {
      // First delete all support messages for this ticket
      await supabase.from("support_messages").delete().eq("ticket_id", id);
      
      // Then delete the ticket
      const { error } = await supabase.from("support_tickets").delete().eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-messages"] });
      toast({ title: "Message deleted successfully" });
      setSelectedMessage(null);
    },
    onError: () => {
      toast({ title: "Failed to delete message", variant: "destructive" });
    },
  });

  const handleDeleteMessage = async () => {
    if (selectedMessage && confirm("Are you sure you want to delete this ticket and all messages? This action cannot be undone.")) {
      deleteMessageMutation.mutate(selectedMessage.id);
    }
  };

  const unreadCount = messages.filter((m) => m.status === "open").length;

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                Messages Center
                {unreadCount > 0 && <Badge variant="destructive">{unreadCount} new</Badge>}
              </CardTitle>
              <CardDescription>Manage user messages and support inquiries</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs value={statusFilter} onValueChange={setStatusFilter}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="open">Open</TabsTrigger>
              <TabsTrigger value="in_progress">In Progress</TabsTrigger>
              <TabsTrigger value="resolved">Resolved</TabsTrigger>
              <TabsTrigger value="closed">Closed</TabsTrigger>
            </TabsList>
            <TabsContent value={statusFilter} className="mt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>From</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {messages.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        No messages found
                      </TableCell>
                    </TableRow>
                  ) : (
                    messages.map((message: any) => (
                      <TableRow
                        key={message.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleViewMessage(message)}
                      >
                       <TableCell>
                          <div className="font-medium">User</div>
                          <div className="text-xs text-muted-foreground">
                            {message.user_wallet?.slice(0, 6)}...{message.user_wallet?.slice(-4)}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-xs truncate">{message.subject}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{message.category}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getPriorityColor(message.priority)}>{message.priority}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getStatusIcon(message.status)}
                            <span className="text-sm capitalize">{message.status}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Message Details Dialog */}
      <Dialog open={!!selectedMessage} onOpenChange={() => setSelectedMessage(null)}>
        <DialogContent className="w-full h-full">
          <DialogHeader>
            <DialogTitle>Support Conversation</DialogTitle>
            <DialogDescription>Manage support ticket and chat with user</DialogDescription>
          </DialogHeader>
          {selectedMessage && (
            <div className="space-y-4 flex flex-col h-full">
              <div className="grid grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
                <div>
                  <p className="text-sm font-medium">User</p>
                  <p className="text-xs text-muted-foreground">
                    {selectedMessage.user_wallet?.slice(0, 8)}...{selectedMessage.user_wallet?.slice(-6)}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium">Subject</p>
                  <p className="text-sm text-muted-foreground">{selectedMessage.subject}</p>
                  <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <span>Category:</span>
                    <Badge variant="outline">{selectedMessage.category}</Badge>
                  </div>
                </div>
              </div>

              {/* Support Messages */}
              <div className="flex-1 border rounded-lg">
                <ScrollArea className="h-[300px] p-4">
                  <div className="space-y-4">
                    {/* Support messages */}
                    {chatMessages.map((msg: any) => {
                      const isFromUser = !msg.is_admin;
                      return (
                        <div key={msg.id} className={`flex gap-2 ${isFromUser ? "" : "flex-row-reverse"}`}>
                          <Avatar className="h-8 w-8">
                            <AvatarFallback
                              className={
                                isFromUser ? "bg-primary text-primary-foreground" : "bg-accent text-accent-foreground"
                              }
                            >
                              {isFromUser ? "U" : "S"}
                            </AvatarFallback>
                          </Avatar>
                          <div className={`flex flex-col ${isFromUser ? "" : "items-end"} max-w-[70%]`}>
                            <span className="text-xs font-medium text-muted-foreground mb-1">
                              {isFromUser ? userName : "Support"}
                            </span>
                            <div
                              className={`rounded-lg px-3 py-2 ${isFromUser ? "bg-muted" : "bg-accent text-accent-foreground"}`}
                            >
                              <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                            </div>
                            <span className="text-xs text-muted-foreground mt-1">
                              {new Date(msg.created_at).toLocaleTimeString()}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>

                {/* Reply Input */}
                <div className="p-4 border-t">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Type your reply as Support..."
                      value={replyMessage}
                      onChange={(e) => setReplyMessage(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendReply();
                        }
                      }}
                    />
                    <Button onClick={handleSendReply} disabled={!replyMessage.trim()}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="category">Category</Label>
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger id="category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">General Inquiry</SelectItem>
                      <SelectItem value="support">Technical Support</SelectItem>
                      <SelectItem value="bug">Report a Bug</SelectItem>
                      <SelectItem value="feature">Feature Request</SelectItem>
                      <SelectItem value="partnership">Partnership</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex gap-2 flex-wrap">
                <Button
                  onClick={() =>
                    updateStatusMutation.mutate({
                      id: selectedMessage.id,
                      status: "resolved",
                    })
                  }
                  variant="default"
                >
                  Mark as Resolved
                </Button>
                <Button
                  onClick={async () => {
                    // Update category
                    const { error } = await supabase
                      .from("support_tickets")
                      .update({
                        category: selectedCategory,
                      })
                      .eq("id", selectedMessage.id);

                    if (!error) {
                      queryClient.invalidateQueries({ queryKey: ["admin-messages"] });
                      toast({ title: "Category updated" });
                    } else {
                      toast({ title: "Failed to update", variant: "destructive" });
                    }
                  }}
                  variant="outline"
                >
                  Update Category
                </Button>
                <Button onClick={handleDeleteMessage} variant="destructive">
                  Delete Ticket
                </Button>
                <Button
                  onClick={() => {
                    setSelectedMessage(null);
                    setChatMessages([]);
                    setReplyMessage("");
                  }}
                  variant="ghost"
                  className="ml-auto"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
