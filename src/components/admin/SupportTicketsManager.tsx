import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdminSupportTickets } from '@/hooks/useSupportTickets';
import { MessageCircle, Send, Clock, User, Tag, AlertCircle, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from '@/hooks/useWallet';
import { useToast } from '@/hooks/use-toast';

export function SupportTicketsManager() {
  const { allTickets, isLoading, sendAdminMessage, updateTicketStatus, deleteTicket, isSendingMessage, isDeletingTicket } = useAdminSupportTickets();
  const { toast } = useToast();
  const { address } = useWallet();
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const { data: messages = [], isLoading: loadingMessages, refetch: refetchMessages } = useQuery({
    queryKey: ['admin-ticket-messages', selectedTicket],
    queryFn: async () => {
      if (!selectedTicket || !address) return [];
      const { data, error } = await supabase.rpc('get_ticket_messages', {
        p_ticket_id: selectedTicket,
        p_requester_wallet: address.toLowerCase(),
      });
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedTicket && !!address,
    refetchInterval: 3600000, // 1 hour
    staleTime: 3500000,
  });

  const handleSendReply = () => {
    if (!selectedTicket || !replyMessage.trim()) return;
    sendAdminMessage({ ticketId: selectedTicket, message: replyMessage });
    setReplyMessage('');
    setTimeout(() => refetchMessages(), 1000);
  };

  const handleUpdateStatus = (ticketId: string, status: 'open' | 'in_progress' | 'resolved' | 'closed') => {
    updateTicketStatus({ ticketId, status });
  };

  const handleDeleteTicket = (ticketId: string) => {
    if (window.confirm('Are you sure you want to delete this ticket? This action cannot be undone.')) {
      deleteTicket(ticketId);
      setSelectedTicket(null); // Clear selection after delete
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open': return 'bg-green-500/20 text-green-300';
      case 'in_progress': return 'bg-blue-500/20 text-blue-300';
      case 'resolved': return 'bg-purple-500/20 text-purple-300';
      case 'closed': return 'bg-gray-500/20 text-gray-300';
      default: return 'bg-gray-500/20 text-gray-300';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'bg-red-500/20 text-red-300';
      case 'high': return 'bg-orange-500/20 text-orange-300';
      case 'normal': return 'bg-blue-500/20 text-blue-300';
      case 'low': return 'bg-gray-500/20 text-gray-300';
      default: return 'bg-gray-500/20 text-gray-300';
    }
  };

  const filteredTickets = statusFilter === 'all' ? allTickets : allTickets.filter((t) => t.status === statusFilter);
  const selectedTicketData = allTickets.find((t) => t.id === selectedTicket);

  if (isLoading) {
    return <div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold mb-2">Support Tickets</h2>
        <p className="text-muted-foreground">Manage user support requests - All admins appear as "Support"</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Tickets</span>
              <Badge variant="secondary">{filteredTickets.length}</Badge>
            </CardTitle>
            <CardDescription>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full mt-2"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Tickets</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[600px]">
              <div className="space-y-2">
                {filteredTickets.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <AlertCircle className="w-8 h-8 mx-auto mb-2" />
                    <p className="text-sm">No tickets found</p>
                  </div>
                ) : (
                  filteredTickets.map((ticket) => (
                    <Card key={ticket.id} className={`cursor-pointer transition-all hover:shadow-md ${selectedTicket === ticket.id ? 'ring-2 ring-primary' : ''}`} onClick={() => setSelectedTicket(ticket.id)}>
                      <CardContent className="p-4 space-y-2">
                        <div className="flex items-start justify-between">
                          <h4 className="font-semibold text-sm line-clamp-1">{ticket.subject}</h4>
                          <Badge className={getStatusColor(ticket.status)} variant="secondary">{ticket.status.replace('_', ' ')}</Badge>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <User className="w-3 h-3" />
                          <span className="truncate">{ticket.user_wallet.slice(0, 6)}...{ticket.user_wallet.slice(-4)}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <Badge className={getPriorityColor(ticket.priority)} variant="outline">{ticket.priority}</Badge>
                          <span className="text-muted-foreground">{format(new Date(ticket.last_message_at), 'MMM dd, HH:mm')}</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          {selectedTicketData ? (
            <>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{selectedTicketData.subject}</CardTitle>
                    <CardDescription className="mt-2">
                      <div className="flex items-center gap-4 text-sm">
                        <span className="flex items-center gap-1"><User className="w-4 h-4" />{selectedTicketData.user_wallet.slice(0, 6)}...{selectedTicketData.user_wallet.slice(-4)}</span>
                        <span className="flex items-center gap-1"><Clock className="w-4 h-4" />{format(new Date(selectedTicketData.created_at), 'PPp')}</span>
                      </div>
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select value={selectedTicketData.status} onValueChange={(value: any) => handleUpdateStatus(selectedTicketData.id, value)}>
                      <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                    {(selectedTicketData.status === 'closed' || selectedTicketData.status === 'resolved') && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDeleteTicket(selectedTicketData.id)}
                        disabled={isDeletingTicket}
                        title="Permanently delete ticket"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px] mb-4">
                  {loadingMessages ? <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-16" />)}</div> : (
                    <div className="space-y-3">
                      {messages.map((msg: any) => (
                        <div key={msg.message_id} className={`flex ${msg.is_admin ? 'justify-start' : 'justify-end'}`}>
                          <div className={`max-w-[75%] rounded-lg p-3 ${msg.is_admin ? 'bg-primary/10 border border-primary/20' : 'bg-secondary'}`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-semibold">{msg.sender_display}</span>
                              <span className="text-xs text-muted-foreground">{format(new Date(msg.created_at), 'p')}</span>
                            </div>
                            <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>

                {(selectedTicketData.status === 'open' || selectedTicketData.status === 'in_progress') && (
                  <div className="space-y-2">
                    <Textarea placeholder="Type your response as Support..." value={replyMessage} onChange={(e) => setReplyMessage(e.target.value)} rows={3} />
                    <Button onClick={handleSendReply} disabled={isSendingMessage || !replyMessage.trim()}>
                      <Send className="w-4 h-4 mr-2" />Send as Support
                    </Button>
                  </div>
                )}
              </CardContent>
            </>
          ) : (
            <CardContent className="flex flex-col items-center justify-center h-[600px]">
              <MessageCircle className="w-16 h-16 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Select a ticket to view details</p>
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}
