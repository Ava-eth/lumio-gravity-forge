// import { useState, useEffect } from "react";
// import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
// import { supabase } from "@/integrations/supabase/client";
// import { Button } from "@/components/ui/button";
// import { Textarea } from "@/components/ui/textarea";
// import { Input } from "@/components/ui/input";
// import { ScrollArea } from "@/components/ui/scroll-area";
// import { Avatar, AvatarFallback } from "@/components/ui/avatar";
// import { Send } from "lucide-react";
// import {
//   Card,
//   CardContent,
//   CardDescription,
//   CardHeader,
//   CardTitle,
// } from "@/components/ui/card";
// import {
//   Dialog,
//   DialogContent,
//   DialogHeader,
//   DialogTitle,
// } from "@/components/ui/dialog";
// import {
//   Table,
//   TableBody,
//   TableCell,
//   TableHead,
//   TableHeader,
//   TableRow,
// } from "@/components/ui/table";
// import { Badge } from "@/components/ui/badge";
// import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
// import { Mail, MailOpen, CheckCircle, Clock } from "lucide-react";
// import { useToast } from "@/hooks/use-toast";
// import { formatDistanceToNow } from "date-fns";

// export function MessagesCenter() {
//   const { toast } = useToast();
//   const queryClient = useQueryClient();
//   const [selectedMessage, setSelectedMessage] = useState<any>(null);
//   const [adminNotes, setAdminNotes] = useState("");
//   const [statusFilter, setStatusFilter] = useState("all");
//   const [replyMessage, setReplyMessage] = useState("");
//   const [chatMessages, setChatMessages] = useState<any[]>([]);

//   // Fetch messages
//   const { data: messages = [] } = useQuery({
//     queryKey: ['admin-messages', statusFilter],
//     queryFn: async () => {
//       let query = supabase
//         .from('user_messages')
//         .select('*')
//         .order('created_at', { ascending: false });
      
//       if (statusFilter !== 'all') {
//         query = query.eq('status', statusFilter);
//       }
      
//       const { data, error } = await query;
//       if (error) throw error;
//       return data;
//     }
//   });

//   // Update message status
//   const updateStatusMutation = useMutation({
//     mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
//       const updateData: any = { status };
//       if (notes !== undefined) {
//         updateData.admin_notes = notes;
//       }
      
//       const { error } = await supabase
//         .from('user_messages')
//         .update(updateData)
//         .eq('id', id);
      
//       if (error) throw error;
//     },
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: ['admin-messages'] });
//       toast({ title: "Message updated" });
//       setSelectedMessage(null);
//       setAdminNotes("");
//     },
//     onError: () => {
//       toast({ title: "Failed to update message", variant: "destructive" });
//     }
//   });

//   const handleViewMessage = async (message: any) => {
//     setSelectedMessage(message);
//     setAdminNotes(message.admin_notes || "");
    
//     // Mark as read if it's unread
//     if (message.status === 'unread') {
//       updateStatusMutation.mutate({ id: message.id, status: 'read' });
//     }

//     // Fetch chat messages for this user
//     const { data } = await supabase
//       .from('chat_messages')
//       .select('*')
//       .or(`sender_wallet.eq.${message.user_wallet},receiver_wallet.eq.${message.user_wallet}`)
//       .order('created_at', { ascending: true });
    
//     setChatMessages(data || []);
//   };

//   // Subscribe to chat messages updates
//   useEffect(() => {
//     if (!selectedMessage) return;

//     const channel = supabase
//       .channel('admin-chat')
//       .on(
//         'postgres_changes',
//         {
//           event: 'INSERT',
//           schema: 'public',
//           table: 'chat_messages',
//         },
//         (payload) => {
//           const newMsg = payload.new as any;
//           if (
//             newMsg.sender_wallet === selectedMessage.user_wallet ||
//             newMsg.receiver_wallet === selectedMessage.user_wallet
//           ) {
//             setChatMessages((prev) => [...prev, newMsg]);
//           }
//         }
//       )
//       .subscribe();

//     return () => {
//       supabase.removeChannel(channel);
//     };
//   }, [selectedMessage]);

//   const handleSendReply = async () => {
//     if (!replyMessage.trim() || !selectedMessage) return;

//     try {
//       const { error } = await supabase.from('chat_messages').insert({
//         sender_wallet: 'admin',
//         receiver_wallet: selectedMessage.user_wallet,
//         message: replyMessage.trim(),
//       });

//       if (error) throw error;

//       setReplyMessage('');
//       toast({ title: 'Reply sent successfully' });
      
//       // Update message status to replied
//       updateStatusMutation.mutate({ 
//         id: selectedMessage.id, 
//         status: 'replied' 
//       });
//     } catch (error) {
//       toast({ 
//         title: 'Failed to send reply', 
//         variant: 'destructive' 
//       });
//     }
//   };

//   const getStatusIcon = (status: string) => {
//     switch (status) {
//       case 'unread':
//         return <Mail className="h-4 w-4" />;
//       case 'read':
//         return <MailOpen className="h-4 w-4" />;
//       case 'replied':
//         return <CheckCircle className="h-4 w-4" />;
//       case 'resolved':
//         return <CheckCircle className="h-4 w-4 text-green-500" />;
//       default:
//         return <Mail className="h-4 w-4" />;
//     }
//   };

//   const getStatusColor = (status: string) => {
//     switch (status) {
//       case 'unread':
//         return 'bg-blue-500';
//       case 'read':
//         return 'bg-yellow-500';
//       case 'replied':
//         return 'bg-purple-500';
//       case 'resolved':
//         return 'bg-green-500';
//       default:
//         return 'bg-gray-500';
//     }
//   };

//   const getPriorityColor = (priority: string) => {
//     switch (priority) {
//       case 'urgent':
//         return 'destructive';
//       case 'high':
//         return 'default';
//       case 'normal':
//         return 'secondary';
//       case 'low':
//         return 'outline';
//       default:
//         return 'secondary';
//     }
//   };

//   const unreadCount = messages.filter(m => m.status === 'unread').length;

//   return (
//     <>
//       <Card>
//         <CardHeader>
//           <div className="flex items-center justify-between">
//             <div>
//               <CardTitle className="flex items-center gap-2">
//                 Messages Center
//                 {unreadCount > 0 && (
//                   <Badge variant="destructive">{unreadCount} new</Badge>
//                 )}
//               </CardTitle>
//               <CardDescription>
//                 Manage user messages and support inquiries
//               </CardDescription>
//             </div>
//           </div>
//         </CardHeader>
//         <CardContent>
//           <Tabs value={statusFilter} onValueChange={setStatusFilter}>
//             <TabsList>
//               <TabsTrigger value="all">All</TabsTrigger>
//               <TabsTrigger value="unread">Unread</TabsTrigger>
//               <TabsTrigger value="read">Read</TabsTrigger>
//               <TabsTrigger value="replied">Replied</TabsTrigger>
//               <TabsTrigger value="resolved">Resolved</TabsTrigger>
//             </TabsList>
//             <TabsContent value={statusFilter} className="mt-4">
//               <Table>
//                 <TableHeader>
//                   <TableRow>
//                     <TableHead>From</TableHead>
//                     <TableHead>Subject</TableHead>
//                     <TableHead>Category</TableHead>
//                     <TableHead>Priority</TableHead>
//                     <TableHead>Status</TableHead>
//                     <TableHead>Date</TableHead>
//                   </TableRow>
//                 </TableHeader>
//                 <TableBody>
//                   {messages.length === 0 ? (
//                     <TableRow>
//                       <TableCell colSpan={6} className="text-center text-muted-foreground">
//                         No messages found
//                       </TableCell>
//                     </TableRow>
//                   ) : (
//                     messages.map((message: any) => (
//                       <TableRow
//                         key={message.id}
//                         className="cursor-pointer hover:bg-muted/50"
//                         onClick={() => handleViewMessage(message)}
//                       >
//                         <TableCell>
//                           <div className="font-medium">{message.user_name || 'Anonymous'}</div>
//                           <div className="text-xs text-muted-foreground">
//                             {message.user_wallet?.slice(0, 6)}...{message.user_wallet?.slice(-4)}
//                           </div>
//                         </TableCell>
//                         <TableCell className="max-w-xs truncate">{message.subject}</TableCell>
//                         <TableCell>
//                           <Badge variant="outline">{message.category}</Badge>
//                         </TableCell>
//                         <TableCell>
//                           <Badge variant={getPriorityColor(message.priority)}>
//                             {message.priority}
//                           </Badge>
//                         </TableCell>
//                         <TableCell>
//                           <div className="flex items-center gap-2">
//                             {getStatusIcon(message.status)}
//                             <span className="text-sm capitalize">{message.status}</span>
//                           </div>
//                         </TableCell>
//                         <TableCell className="text-sm text-muted-foreground">
//                           {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
//                         </TableCell>
//                       </TableRow>
//                     ))
//                   )}
//                 </TableBody>
//               </Table>
//             </TabsContent>
//           </Tabs>
//         </CardContent>
//       </Card>

//       {/* Message Details Dialog */}
//       <Dialog open={!!selectedMessage} onOpenChange={() => setSelectedMessage(null)}>
//         <DialogContent className="max-w-3xl max-h-[80vh]">
//           <DialogHeader>
//             <DialogTitle>Support Conversation</DialogTitle>
//           </DialogHeader>
//           {selectedMessage && (
//             <div className="space-y-4 flex flex-col h-full">
//               <div className="grid grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
//                 <div>
//                   <p className="text-sm font-medium">User</p>
//                   <p className="text-sm text-muted-foreground">
//                     {selectedMessage.user_name || 'Anonymous'}
//                   </p>
//                   <p className="text-xs text-muted-foreground">
//                     {selectedMessage.user_wallet?.slice(0, 8)}...{selectedMessage.user_wallet?.slice(-6)}
//                   </p>
//                   {selectedMessage.user_email && (
//                     <p className="text-xs text-muted-foreground">
//                       {selectedMessage.user_email}
//                     </p>
//                   )}
//                 </div>
//                 <div>
//                   <p className="text-sm font-medium">Subject</p>
//                   <p className="text-sm text-muted-foreground">{selectedMessage.subject}</p>
//                   <p className="text-xs text-muted-foreground mt-1">
//                     Category: <Badge variant="outline" className="ml-1">{selectedMessage.category}</Badge>
//                   </p>
//                 </div>
//               </div>

//               {/* Chat Messages */}
//               <div className="flex-1 border rounded-lg">
//                 <ScrollArea className="h-[300px] p-4">
//                   <div className="space-y-4">
//                     {/* Initial message */}
//                     <div className="flex gap-2">
//                       <Avatar className="h-8 w-8">
//                         <AvatarFallback className="bg-primary text-primary-foreground">U</AvatarFallback>
//                       </Avatar>
//                       <div className="flex flex-col max-w-[70%]">
//                         <span className="text-xs font-medium text-muted-foreground mb-1">User</span>
//                         <div className="rounded-lg px-3 py-2 bg-muted">
//                           <p className="text-sm whitespace-pre-wrap">{selectedMessage.message}</p>
//                         </div>
//                         <span className="text-xs text-muted-foreground mt-1">
//                           {new Date(selectedMessage.created_at).toLocaleString()}
//                         </span>
//                       </div>
//                     </div>

//                     {/* Chat messages */}
//                     {chatMessages.map((msg) => {
//                       const isFromUser = msg.sender_wallet === selectedMessage.user_wallet;
//                       return (
//                         <div 
//                           key={msg.id} 
//                           className={`flex gap-2 ${isFromUser ? '' : 'flex-row-reverse'}`}
//                         >
//                           <Avatar className="h-8 w-8">
//                             <AvatarFallback className={isFromUser ? 'bg-primary text-primary-foreground' : 'bg-accent text-accent-foreground'}>
//                               {isFromUser ? 'U' : 'S'}
//                             </AvatarFallback>
//                           </Avatar>
//                           <div className={`flex flex-col ${isFromUser ? '' : 'items-end'} max-w-[70%]`}>
//                             <span className="text-xs font-medium text-muted-foreground mb-1">
//                               {isFromUser ? 'User' : 'Support'}
//                             </span>
//                             <div className={`rounded-lg px-3 py-2 ${isFromUser ? 'bg-muted' : 'bg-accent text-accent-foreground'}`}>
//                               <p className="text-sm">{msg.message}</p>
//                             </div>
//                             <span className="text-xs text-muted-foreground mt-1">
//                               {new Date(msg.created_at).toLocaleTimeString()}
//                             </span>
//                           </div>
//                         </div>
//                       );
//                     })}
//                   </div>
//                 </ScrollArea>

//                 {/* Reply Input */}
//                 <div className="p-4 border-t">
//                   <div className="flex gap-2">
//                     <Input
//                       placeholder="Type your reply as Support..."
//                       value={replyMessage}
//                       onChange={(e) => setReplyMessage(e.target.value)}
//                       onKeyDown={(e) => {
//                         if (e.key === 'Enter' && !e.shiftKey) {
//                           e.preventDefault();
//                           handleSendReply();
//                         }
//                       }}
//                     />
//                     <Button onClick={handleSendReply} disabled={!replyMessage.trim()}>
//                       <Send className="h-4 w-4" />
//                     </Button>
//                   </div>
//                 </div>
//               </div>

//               <div>
//                 <p className="text-sm font-medium mb-2">Internal Admin Notes</p>
//                 <Textarea
//                   value={adminNotes}
//                   onChange={(e) => setAdminNotes(e.target.value)}
//                   placeholder="Add internal notes (not visible to user)..."
//                   rows={2}
//                 />
//               </div>

//               <div className="flex gap-2">
//                 <Button
//                   onClick={() => updateStatusMutation.mutate({
//                     id: selectedMessage.id,
//                     status: 'resolved',
//                     notes: adminNotes
//                   })}
//                   variant="default"
//                 >
//                   Mark as Resolved
//                 </Button>
//                 <Button
//                   onClick={() => updateStatusMutation.mutate({
//                     id: selectedMessage.id,
//                     status: 'read',
//                     notes: adminNotes
//                   })}
//                   variant="outline"
//                 >
//                   Save Notes
//                 </Button>
//                 <Button
//                   onClick={() => {
//                     setSelectedMessage(null);
//                     setChatMessages([]);
//                     setReplyMessage('');
//                   }}
//                   variant="ghost"
//                   className="ml-auto"
//                 >
//                   Close
//                 </Button>
//               </div>
//             </div>
//           )}
//         </DialogContent>
//       </Dialog>
//     </>
//   );
// }

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Send } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Mail, MailOpen, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

export function MessagesCenter() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedMessage, setSelectedMessage] = useState<any>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [replyMessage, setReplyMessage] = useState("");
  const [chatMessages, setChatMessages] = useState<any[]>([]);

  // Fetch messages
  const { data: messages = [] } = useQuery({
    queryKey: ['admin-messages', statusFilter],
    queryFn: async () => {
      let query = supabase
        .from('user_messages')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data;
    }
  });

  // CHANGED: ADDED THIS useEffect TO LISTEN FOR NEW TICKETS GLOBALLY
  useEffect(() => {
    const channel = supabase
      .channel('user-messages-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_messages',
        },
        (payload) => {
          console.log('New message ticket received!', payload);
          // Invalidate the query to refetch the list, making the new ticket appear
          queryClient.invalidateQueries({ queryKey: ['admin-messages'] });
          toast({ title: "📬 You have a new message!" });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, toast]);


  // Update message status
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
      const updateData: any = { status };
      if (notes !== undefined) {
        updateData.admin_notes = notes;
      }
      
      const { error } = await supabase
        .from('user_messages')
        .update(updateData)
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-messages'] });
      toast({ title: "Message updated" });
      setSelectedMessage(null);
      setAdminNotes("");
    },
    onError: () => {
      toast({ title: "Failed to update message", variant: "destructive" });
    }
  });

  const handleViewMessage = async (message: any) => {
    setSelectedMessage(message);
    setAdminNotes(message.admin_notes || "");
    
    // Mark as read if it's unread
    if (message.status === 'unread') {
      updateStatusMutation.mutate({ id: message.id, status: 'read' });
    }

    // Fetch chat messages for this user
    const { data } = await supabase
      .from('chat_messages')
      .select('*')
      .or(`sender_wallet.eq.${message.user_wallet},receiver_wallet.eq.${message.user_wallet}`)
      .order('created_at', { ascending: true });
    
    setChatMessages(data || []);
  };

  // Subscribe to chat messages updates FOR AN OPEN CONVERSATION
  useEffect(() => {
    if (!selectedMessage) return;

    const channel = supabase
      .channel('admin-chat')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
        },
        (payload) => {
          const newMsg = payload.new as any;
          if (
            newMsg.sender_wallet === selectedMessage.user_wallet ||
            newMsg.receiver_wallet === selectedMessage.user_wallet
          ) {
            setChatMessages((prev) => [...prev, newMsg]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedMessage]);

  const handleSendReply = async () => {
    if (!replyMessage.trim() || !selectedMessage) return;

    try {
      const { error } = await supabase.from('chat_messages').insert({
        sender_wallet: 'admin',
        receiver_wallet: selectedMessage.user_wallet,
        message: replyMessage.trim(),
      });

      if (error) throw error;

      setReplyMessage('');
      toast({ title: 'Reply sent successfully' });
      
      // Update message status to replied
      updateStatusMutation.mutate({ 
        id: selectedMessage.id, 
        status: 'replied' 
      });
    } catch (error) {
      toast({ 
        title: 'Failed to send reply', 
        variant: 'destructive' 
      });
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'unread':
        return <Mail className="h-4 w-4" />;
      case 'read':
        return <MailOpen className="h-4 w-4" />;
      case 'replied':
        return <CheckCircle className="h-4 w-4" />;
      case 'resolved':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      default:
        return <Mail className="h-4 w-4" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'destructive';
      case 'high':
        return 'default';
      case 'normal':
        return 'secondary';
      case 'low':
        return 'outline';
      default:
        return 'secondary';
    }
  };

  const unreadCount = messages.filter(m => m.status === 'unread').length;

  return (
    <>
      <Card>
        {/* ... The rest of your JSX remains exactly the same ... */}
      </Card>

      <Dialog open={!!selectedMessage} onOpenChange={() => setSelectedMessage(null)}>
        {/* ... The rest of your JSX remains exactly the same ... */}
      </Dialog>
    </>
  );
}