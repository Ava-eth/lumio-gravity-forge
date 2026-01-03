import { useState, useRef, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useSupportTickets } from '@/hooks/useSupportTickets';
import { MessageCircle, Send, X, AlertCircle, CheckCircle, Sparkles } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';

interface SupportTicketDialogProps {
  prefilledSubject?: string;
  prefilledCategory?: string;
}

export function SupportTicketDialog({ prefilledSubject, prefilledCategory }: SupportTicketDialogProps = {}) {
  const [open, setOpen] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [newTicketData, setNewTicketData] = useState({
    subject: prefilledSubject || '',
    category: prefilledCategory || 'general',
    message: '',
    priority: 'normal',
  });

  const {
    activeTicket,
    messages,
    loadingTicket,
    loadingMessages,
    createTicket,
    sendMessage,
    closeTicket,
    isCreatingTicket,
    isSendingMessage,
  } = useSupportTickets();

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Listen for custom event to open support chat (from "Contact Admin" buttons across the app)
  useEffect(() => {
    const handleOpenSupport = (event: CustomEvent) => {
      // Optionally prefill data from event detail
      if (event.detail?.subject) {
        setNewTicketData(prev => ({ ...prev, subject: event.detail.subject }));
      }
      if (event.detail?.category) {
        setNewTicketData(prev => ({ ...prev, category: event.detail.category }));
      }
      setOpen(true);
    };

    window.addEventListener('open-support-chat', handleOpenSupport as EventListener);
    return () => {
      window.removeEventListener('open-support-chat', handleOpenSupport as EventListener);
    };
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleCreateTicket = () => {
    if (!newTicketData.subject || !newTicketData.message) return;
    createTicket(newTicketData);
    setNewTicketData({ subject: '', category: 'general', message: '', priority: 'normal' });
  };

  const handleSendMessage = () => {
    if (!newMessage.trim() || !activeTicket) return;
    sendMessage({ ticketId: activeTicket.ticket_id, message: newMessage });
    setNewMessage('');
  };

  const handleCloseTicket = () => {
    if (!activeTicket) return;
    if (confirm('Are you sure you want to close this ticket?')) {
      closeTicket(activeTicket.ticket_id);
      setOpen(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open':
        return 'bg-green-500/20 text-green-300';
      case 'in_progress':
        return 'bg-blue-500/20 text-blue-300';
      case 'resolved':
        return 'bg-purple-500/20 text-purple-300';
      case 'closed':
        return 'bg-gray-500/20 text-gray-300';
      default:
        return 'bg-gray-500/20 text-gray-300';
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <motion.div
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <Button 
            size="lg" 
            className="rounded-full shadow-lg bg-gradient-to-r from-lumio-primary to-amber-500 hover:opacity-90 relative"
          >
            <MessageCircle className="w-5 h-5 mr-2" />
            Support
            <AnimatePresence>
              {activeTicket && activeTicket.unread_admin_messages > 0 && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  className="absolute -top-1 -right-1"
                >
                  <Badge variant="destructive" className="min-w-[20px] h-5 flex items-center justify-center text-xs animate-pulse">
                    {activeTicket.unread_admin_messages}
                  </Badge>
                </motion.div>
              )}
            </AnimatePresence>
          </Button>
        </motion.div>
      </DialogTrigger>

      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col bg-gradient-to-b from-background to-background/95 border-lumio-primary/20">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-lumio-primary to-amber-500 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span>Premium Support</span>
          </DialogTitle>
          <DialogDescription>
            {activeTicket ? 'Continue your conversation with our support team' : 'Get priority assistance from our dedicated support team'}
          </DialogDescription>
        </DialogHeader>

        {loadingTicket ? (
          <div className="space-y-4">
            <Skeleton className="h-20" />
            <Skeleton className="h-40" />
          </div>
        ) : activeTicket ? (
          <div className="flex-1 flex flex-col gap-4 min-h-0">
            {/* Ticket Header */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h3 className="font-semibold">{activeTicket.subject}</h3>
                    <p className="text-sm text-muted-foreground">
                      Category: {activeTicket.category} • Created {format(new Date(activeTicket.created_at), 'PPp')}
                    </p>
                  </div>
                  <Badge className={getStatusColor(activeTicket.status)}>{activeTicket.status.replace('_', ' ')}</Badge>
                </div>
                {activeTicket.status === 'open' || activeTicket.status === 'in_progress' ? (
                  <Button variant="outline" size="sm" onClick={handleCloseTicket} className="mt-2">
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Close Ticket
                  </Button>
                ) : null}
              </CardContent>
            </Card>

            {/* Messages */}
            <ScrollArea className="flex-1 px-2">
              {loadingMessages ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-16" />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {messages.map((msg) => (
                    <div
                      key={msg.message_id}
                      className={`flex ${msg.is_admin ? 'justify-start' : 'justify-end'}`}
                    >
                      <div
                        className={`max-w-[75%] rounded-lg p-3 ${
                          msg.is_admin
                            ? 'bg-primary/10 border border-primary/20'
                            : 'bg-secondary'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-semibold">
                            {msg.sender_display}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(msg.created_at), 'p')}
                          </span>
                        </div>
                        <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                      </div>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </ScrollArea>

            {/* Message Input */}
            {(activeTicket.status === 'open' || activeTicket.status === 'in_progress') && (
              <div className="flex gap-2">
                <Input
                  placeholder="Type your message..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                  disabled={isSendingMessage}
                />
                <Button onClick={handleSendMessage} disabled={isSendingMessage || !newMessage.trim()}>
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Subject</label>
              <Input
                placeholder="Brief description of your issue"
                value={newTicketData.subject}
                onChange={(e) => setNewTicketData({ ...newTicketData, subject: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Category</label>
                <Select
                  value={newTicketData.category}
                  onValueChange={(value) => setNewTicketData({ ...newTicketData, category: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="technical">Technical</SelectItem>
                    <SelectItem value="billing">Billing</SelectItem>
                    <SelectItem value="nft">NFT Issue</SelectItem>
                    <SelectItem value="marketplace">Marketplace</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Priority</label>
                <Select
                  value={newTicketData.priority}
                  onValueChange={(value) => setNewTicketData({ ...newTicketData, priority: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Message</label>
              <Textarea
                placeholder="Describe your issue in detail..."
                value={newTicketData.message}
                onChange={(e) => setNewTicketData({ ...newTicketData, message: e.target.value })}
                rows={6}
              />
            </div>

            <div className="flex items-start gap-2 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
              <AlertCircle className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-muted-foreground">
                You can only have one active ticket at a time. Once your issue is resolved, you can create a new ticket.
              </p>
            </div>

            <Button
              onClick={handleCreateTicket}
              disabled={isCreatingTicket || !newTicketData.subject || !newTicketData.message}
              className="w-full"
            >
              {isCreatingTicket ? 'Creating...' : 'Create Support Ticket'}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
