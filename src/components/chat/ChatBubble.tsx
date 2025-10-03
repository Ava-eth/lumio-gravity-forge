import { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { useWallet } from '@/hooks/useWallet';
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
      
      const unread = (data || []).filter(
        msg => msg.sender_wallet !== user.wallet_address && !msg.read
      ).length;
      setUnreadCount(unread);
    };

    fetchMessages();
  }, [isConnected, user?.wallet_address]);

  // Subscribe to realtime updates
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
          if (
            newMessage.sender_wallet === user.wallet_address ||
            newMessage.receiver_wallet === user.wallet_address ||
            !newMessage.receiver_wallet
          ) {
            setMessages((prev) => [...prev, newMessage]);
            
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
    }
  }, [isOpen, unreadCount]);

  // CHANGED: COMPLETELY REVISED THIS FUNCTION
  const handleSendMessage = async () => {
    if (!message.trim() || !user?.wallet_address) return;

    setLoading(true);
    const trimmedMessage = message.trim();
    const isNewConversation = messages.length === 0;

    try {
      // If this is the first message, create a "ticket" in user_messages
      if (isNewConversation) {
        const { error: ticketError } = await supabase
          .from('user_messages')
          .insert({
            user_wallet: user.wallet_address,
            user_name: user.username || 'Anonymous', // Assuming you have username
            subject: `New chat: ${trimmedMessage.substring(0, 40)}...`,
            message: trimmedMessage,
            category: 'Chat Support',
            priority: 'normal',
            status: 'unread',
          });
        
        if (ticketError) throw ticketError;
      }
      
      // Always insert into chat_messages to appear in the bubble UI instantly
      const { error: chatError } = await supabase.from('chat_messages').insert({
        sender_wallet: user.wallet_address,
        message: trimmedMessage,
      });

      if (chatError) throw chatError;

      setMessage('');
      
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

  if (!isConnected) return null;

  return (
    <>
      {/* ... The rest of your JSX remains exactly the same ... */}
    </>
  );
}