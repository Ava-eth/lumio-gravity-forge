import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAdminMessages, type AdminMessage } from '@/hooks/useAdminMessages';
import { useWallet } from '@/hooks/useWallet';
import { useAdminPrivileges } from '@/hooks/useAdminPrivileges';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Bell, 
  X, 
  Mail, 
  MailOpen, 
  Trophy, 
  Gift, 
  AlertCircle,
  ExternalLink,
  CheckCheck,
  ChevronDown,
  Sparkles
} from 'lucide-react';
import { format } from 'date-fns';

export function AdminNotifications() {
  const { isConnected } = useWallet();
  const { isAdmin } = useAdminPrivileges();
  const { messages, unreadCount, markAsRead, markAllAsRead, isLoading } = useAdminMessages();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<AdminMessage | null>(null);
  const [hasAnimatedBell, setHasAnimatedBell] = useState(false);

  // Animate bell when there are unread messages
  useEffect(() => {
    if (unreadCount > 0 && !hasAnimatedBell) {
      setHasAnimatedBell(true);
      // Reset after animation
      setTimeout(() => setHasAnimatedBell(false), 3000);
    }
  }, [unreadCount, hasAnimatedBell]);

  // Don't show for admins (they use the admin panel) or disconnected users
  if (!isConnected || isAdmin) return null;

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'raffle_win':
        return <Trophy className="w-4 h-4 text-yellow-500" />;
      case 'reward_claim':
        return <Gift className="w-4 h-4 text-purple-500" />;
      case 'important':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Mail className="w-4 h-4 text-lumio-primary" />;
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'raffle_win':
        return 'from-yellow-500/20 to-amber-500/10 border-yellow-500/30';
      case 'reward_claim':
        return 'from-purple-500/20 to-pink-500/10 border-purple-500/30';
      case 'important':
        return 'from-red-500/20 to-orange-500/10 border-red-500/30';
      default:
        return 'from-lumio-primary/20 to-orange-500/10 border-lumio-primary/30';
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return <Badge variant="destructive" className="text-xs">Urgent</Badge>;
      case 'high':
        return <Badge className="bg-orange-500/20 text-orange-500 text-xs">High</Badge>;
      default:
        return null;
    }
  };

  const handleOpenMessage = (message: AdminMessage) => {
    setSelectedMessage(message);
    if (!message.is_read) {
      markAsRead(message.id);
    }
  };

  // Only show bell when there are unread messages (or drawer is open)
  const showBell = unreadCount > 0 || isOpen;

  return (
    <>
      {/* Notification Bell Button - Only visible when there are unread messages */}
      <AnimatePresence>
        {showBell && (
          <motion.div
            className="fixed bottom-24 right-6 z-[9998]"
            initial={{ opacity: 0, scale: 0.5, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.5, y: 20 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
          >
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
        >
          <Button
            onClick={() => setIsOpen(!isOpen)}
            size="lg"
            className={`rounded-full shadow-lg relative ${
              unreadCount > 0 
                ? 'bg-gradient-to-r from-lumio-primary to-amber-500 hover:opacity-90' 
                : 'bg-secondary hover:bg-secondary/80'
            }`}
          >
            <motion.div
              animate={hasAnimatedBell && unreadCount > 0 ? {
                rotate: [0, -15, 15, -15, 15, 0],
                scale: [1, 1.2, 1],
              } : {}}
              transition={{ duration: 0.5 }}
            >
              <Bell className="w-5 h-5" />
            </motion.div>
            
            {/* Unread Badge */}
            <AnimatePresence>
              {unreadCount > 0 && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  className="absolute -top-1 -right-1"
                >
                  <Badge 
                    variant="destructive" 
                    className="min-w-[22px] h-[22px] flex items-center justify-center text-xs font-bold animate-pulse"
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Badge>
                </motion.div>
              )}
            </AnimatePresence>
          </Button>
        </motion.div>
      </motion.div>
        )}
      </AnimatePresence>

      {/* Notification Drawer */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-[9999]"
              onClick={() => {
                setIsOpen(false);
                setSelectedMessage(null);
              }}
            />

            {/* Notification Panel */}
            <motion.div
              initial={{ opacity: 0, x: 100, y: 100 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              exit={{ opacity: 0, x: 100, y: 100 }}
              className="fixed bottom-6 right-6 w-[400px] max-w-[calc(100vw-48px)] z-[10000]"
            >
              <Card className="bg-background/95 backdrop-blur-lg border-lumio-primary/20 shadow-2xl">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-lumio-primary to-amber-500 flex items-center justify-center">
                        <Sparkles className="w-4 h-4 text-white" />
                      </div>
                      <span>Notifications</span>
                      {unreadCount > 0 && (
                        <Badge variant="secondary">{unreadCount} new</Badge>
                      )}
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => markAllAsRead()}
                          className="text-xs"
                        >
                          <CheckCheck className="w-4 h-4 mr-1" />
                          Mark all read
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setIsOpen(false);
                          setSelectedMessage(null);
                        }}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  <AnimatePresence mode="wait">
                    {selectedMessage ? (
                      // Message Detail View
                      <motion.div
                        key="detail"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="p-4"
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedMessage(null)}
                          className="mb-4"
                        >
                          ← Back to messages
                        </Button>

                        <div className={`p-4 rounded-lg bg-gradient-to-br ${getCategoryColor(selectedMessage.category)} border`}>
                          <div className="flex items-start gap-3 mb-3">
                            <div className="w-10 h-10 rounded-full bg-background/50 flex items-center justify-center">
                              {getCategoryIcon(selectedMessage.category)}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold">{selectedMessage.subject}</h3>
                                {getPriorityBadge(selectedMessage.priority)}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {format(new Date(selectedMessage.created_at), 'PPp')}
                              </p>
                            </div>
                          </div>

                          <div className="whitespace-pre-wrap text-sm leading-relaxed">
                            {selectedMessage.message}
                          </div>

                          {/* Show transaction hash if present */}
                          {selectedMessage.metadata?.tx_hash && (
                            <div className="mt-4 p-3 rounded-lg bg-background/50">
                              <p className="text-xs text-muted-foreground mb-1">Transaction Hash</p>
                              <div className="flex items-center gap-2">
                                <code className="text-xs font-mono break-all">
                                  {selectedMessage.metadata.tx_hash}
                                </code>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="shrink-0"
                                  onClick={() => window.open(`https://explorer.gravity.xyz/tx/${selectedMessage.metadata.tx_hash}`, '_blank')}
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ) : (
                      // Message List View
                      <motion.div
                        key="list"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                      >
                        <ScrollArea className="h-[400px]">
                          {isLoading ? (
                            <div className="p-4 text-center text-muted-foreground">
                              Loading messages...
                            </div>
                          ) : messages.length > 0 ? (
                            <div className="divide-y divide-border">
                              {messages.map((message) => (
                                <motion.div
                                  key={message.id}
                                  className={`p-4 cursor-pointer transition-colors hover:bg-muted/50 ${
                                    !message.is_read ? 'bg-lumio-primary/5' : ''
                                  }`}
                                  onClick={() => handleOpenMessage(message)}
                                  whileHover={{ x: 4 }}
                                >
                                  <div className="flex items-start gap-3">
                                    <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center shrink-0">
                                      {getCategoryIcon(message.category)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2">
                                        <h4 className={`font-medium truncate ${!message.is_read ? 'text-white' : 'text-muted-foreground'}`}>
                                          {message.subject}
                                        </h4>
                                        {!message.is_read && (
                                          <div className="w-2 h-2 rounded-full bg-lumio-primary shrink-0" />
                                        )}
                                      </div>
                                      <p className="text-sm text-muted-foreground line-clamp-1 mt-1">
                                        {message.message}
                                      </p>
                                      <div className="flex items-center gap-2 mt-2">
                                        {getPriorityBadge(message.priority)}
                                        <span className="text-xs text-muted-foreground">
                                          {format(new Date(message.created_at), 'MMM d, h:mm a')}
                                        </span>
                                      </div>
                                    </div>
                                    <ChevronDown className="w-4 h-4 text-muted-foreground rotate-[-90deg] shrink-0" />
                                  </div>
                                </motion.div>
                              ))}
                            </div>
                          ) : (
                            <div className="p-8 text-center text-muted-foreground">
                              <Bell className="w-12 h-12 mx-auto mb-4 opacity-30" />
                              <p className="font-medium">No notifications yet</p>
                              <p className="text-sm mt-1">We'll notify you about raffle wins, rewards, and more!</p>
                            </div>
                          )}
                        </ScrollArea>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </CardContent>
              </Card>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
