import { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { useWallet } from '@/hooks/useWallet';
import { useAdminPrivileges } from '@/hooks/useAdminPrivileges';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

interface ChatMessage {
  id: string;
  sender_wallet: string;
  receiver_wallet: string | null;
  message: string;
  created_at: string;
  read: boolean;
}

export function ChatBubble() {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { user, isConnected } = useWallet();
  const { isAdmin } = useAdminPrivileges();
  const { toast } = useToast();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Fetch messages
  useEffect(() => {
    if (!isConnected || !user?.wallet_address) return;

    const fetchMessages = async () => {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .or(`sender_wallet.eq.${user.wallet_address},receiver_wallet.eq.${user.wallet_address},receiver_wallet.is.null`)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error fetching messages:', error);
        return;
      }

      setMessages(data || []);
      
      // Calculate unread messages (messages not from current user and not read)
      const unread = (data || []).filter(
        msg => msg.sender_wallet !== user.wallet_address && !msg.read
      ).length;
      setUnreadCount(unread);
    };

    fetchMessages();
  }, [isConnected, user?.wallet_address]);

  // Subscribe to realtime updatess
  useEffect(() => {
    if (!isConnected || !user?.wallet_address) return;

    const channel = supabase
      .channel('chat-messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
        },
        (payload) => {
          const newMessage = payload.new as ChatMessage;
          // Only add if it's relevant to this user
          if (
            newMessage.sender_wallet === user.wallet_address ||
            newMessage.receiver_wallet === user.wallet_address ||
            !newMessage.receiver_wallet
          ) {
            setMessages((prev) => [...prev, newMessage]);
            
            // Increment unread count if message is not from current user
            if (newMessage.sender_wallet !== user.wallet_address && !isOpen) {
              setUnreadCount(prev => prev + 1);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isConnected, user?.wallet_address, isOpen]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Mark messages as read when chat is opened
  useEffect(() => {
    if (isOpen && unreadCount > 0) {
      setUnreadCount(0);
      // Optionally update database to mark messages as read
      // This would require additional backend logic
    }
  }, [isOpen, unreadCount]);

  const handleSendMessage = async () => {
    if (!message.trim() || !user?.wallet_address) return;

    setLoading(true);
    try {
      // Insert chat message
      const { error: chatError } = await supabase.from('chat_messages').insert({
        sender_wallet: user.wallet_address,
        receiver_wallet: null, // Admin messages
        message: message.trim(),
      });

      if (chatError) throw chatError;

      // Create support ticket if this is the first message from this user
      const { data: existingTickets } = await supabase
        .from('user_messages')
        .select('id')
        .eq('user_wallet', user.wallet_address)
        .eq('status', 'unread')
        .maybeSingle();

      if (!existingTickets) {
        const { error: ticketError } = await supabase.from('user_messages').insert({
          user_wallet: user.wallet_address,
          user_name: user.display_name || `User ${user.wallet_address.slice(0, 6)}...${user.wallet_address.slice(-4)}`,
          user_email: null,
          subject: 'Support Request',
          message: message.trim(),
          category: 'general',
          priority: 'normal',
          status: 'unread',
        });

        if (ticketError) {
          console.error('Failed to create ticket:', ticketError);
        }
      }

      setMessage('');
      toast({
        title: 'Message sent',
        description: 'Your message has been sent to support.',
      });
    } catch (error) {
      console.error('Error sending message:', error);
      toast({
        title: 'Error',
        description: 'Failed to send message. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  // Hide chat bubble for admins - they use the admin panel instead
  if (!isConnected || isAdmin) return null;

  return (
    <>
     {/* Chat Bubble Button */}
{!isOpen && (
  <Button
    onClick={() => setIsOpen(true)}
    className="fixed bottom-6 right-6 h-12 w-12 rounded-full 
               shadow-2xl bg-gradient-to-r from-primary to-accent 
               hover:shadow-xl hover:scale-110 transition-all 
               z-[9999]" // bumped z-index to always stay on top
    size="icon"
  >
    <MessageCircle className="h-6 w-6" />
    {unreadCount > 0 && (
      <span
        className="absolute -top-1 -right-1 h-6 w-6 bg-red-500 
                   text-white text-xs font-bold rounded-full 
                   flex items-center justify-center animate-pulse"
      >
        {unreadCount > 9 ? '9+' : unreadCount}
      </span>
    )}
  </Button>
)}

      {/* Chat Window */}
      {isOpen && (
        <Card className="fixed bottom-6 right-6 w-96 h-[500px] shadow-2xl z-[999] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-primary/10 to-accent/10">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-primary" />
              <div>
                <h3 className="font-semibold">Support Chat</h3>
                <p className="text-xs text-muted-foreground">We typically reply in minutes</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsOpen(false)}
              className="h-8 w-8"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Messages */}
          <ScrollArea className="flex-1 p-4" ref={scrollRef}>
            <div className="space-y-4">
              {messages.length === 0 && (
                <div className="text-center text-muted-foreground text-sm py-8">
                  <MessageCircle className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No messages yet. Start a conversation!</p>
                </div>
              )}
              {messages.map((msg) => {
                const isOwnMessage = msg.sender_wallet === user?.wallet_address;
                const senderLabel = isOwnMessage ? 'User' : 'Support';
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-2 ${isOwnMessage ? 'flex-row-reverse' : 'flex-row'}`}
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className={isOwnMessage ? 'bg-primary text-primary-foreground' : 'bg-accent text-accent-foreground'}>
                        {isOwnMessage ? 'U' : 'S'}
                      </AvatarFallback>
                    </Avatar>
                    <div className={`flex flex-col ${isOwnMessage ? 'items-end' : 'items-start'} max-w-[70%]`}>
                      <span className="text-xs font-medium text-muted-foreground mb-1">
                        {senderLabel}
                      </span>
                      <div
                        className={`rounded-lg px-3 py-2 ${
                          isOwnMessage
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted'
                        }`}
                      >
                        <p className="text-sm">{msg.message}</p>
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

          {/* Input */}
          <div className="p-4 border-t">
            <div className="flex gap-2">
              <Input
                placeholder="Type your message..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                disabled={loading}
              />
              <Button
                onClick={handleSendMessage}
                disabled={!message.trim() || loading}
                size="icon"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
