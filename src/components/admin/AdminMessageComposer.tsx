import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAdminMessageSender, useRecentRaffleWinnersForMessaging, type UserSearchResult } from '@/hooks/useAdminMessages';
import { 
  Send, 
  Search, 
  User, 
  Trophy, 
  Clock, 
  Mail, 
  MessageSquare,
  Sparkles,
  Gift,
  AlertCircle,
  CheckCircle,
  Loader2,
  Copy,
  ExternalLink
} from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '@/hooks/use-toast';

const MESSAGE_TEMPLATES = [
  {
    id: 'raffle_win',
    name: '🎉 Raffle Win',
    subject: '🎉 Congratulations! You Won the Raffle!',
    message: `Congratulations! 🎊

You've been selected as the winner of our weekly raffle!

Prize: {prize}
Transaction Hash: {tx_hash}

Your prize has been sent to your wallet. You can verify the transaction on the Gravity Explorer.

Thank you for participating in LUMIO! 🚀`,
    category: 'raffle_win',
    priority: 'high',
  },
  {
    id: 'reward_nft',
    name: '✨ NFT Reward',
    subject: '✨ Your NFT Reward is Ready!',
    message: `Great news! 🎁

Your NFT reward from the Mystery Box is ready to be claimed.

Please visit the Rewards page to mint your exclusive NFT.

Collection: {collection_name}
Rarity: {rarity}

Don't miss out - claim it now!`,
    category: 'reward_claim',
    priority: 'normal',
  },
  {
    id: 'g_token_sent',
    name: '💰 G Tokens Sent',
    subject: '💰 G Tokens Have Been Sent!',
    message: `Your G Token reward has been processed! 🪙

Amount: {amount} G Tokens
Transaction Hash: {tx_hash}

You can verify this transaction on the Gravity Explorer.

Enjoy your tokens!`,
    category: 'reward_claim',
    priority: 'normal',
  },
  {
    id: 'custom',
    name: '📝 Custom Message',
    subject: '',
    message: '',
    category: 'general',
    priority: 'normal',
  },
];

export function AdminMessageComposer() {
  const { toast } = useToast();
  const { 
    searchUsers, 
    isSearching, 
    searchResults, 
    sendMessage, 
    isSending,
    sentMessages,
    loadingSentMessages,
  } = useAdminMessageSender();
  
  const { data: raffleWinners, isLoading: loadingWinners } = useRecentRaffleWinnersForMessaging();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserSearchResult | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('custom');
  const [formData, setFormData] = useState({
    subject: '',
    message: '',
    category: 'general',
    priority: 'normal',
    txHash: '',
  });

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    await searchUsers(searchQuery);
  };

  const handleSelectUser = (user: UserSearchResult) => {
    setSelectedUser(user);
    setSearchQuery('');
  };

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplate(templateId);
    const template = MESSAGE_TEMPLATES.find(t => t.id === templateId);
    if (template && templateId !== 'custom') {
      setFormData(prev => ({
        ...prev,
        subject: template.subject,
        message: template.message,
        category: template.category,
        priority: template.priority,
      }));
    }
  };

  const handleSelectRaffleWinner = (winner: any) => {
    setSelectedUser({
      wallet_address: winner.winner_wallet,
      display_name: null,
      avatar_url: null,
      lp_balance: 0,
    });
    // Auto-select raffle win template
    handleSelectTemplate('raffle_win');
    // Pre-fill prize info
    const prize = winner.raffles?.g_token_prize 
      ? `${winner.raffles.g_token_prize} G Tokens`
      : winner.raffles?.custom_prize || 'Raffle Prize';
    setFormData(prev => ({
      ...prev,
      message: prev.message.replace('{prize}', prize),
    }));
  };

  const handleSend = () => {
    if (!selectedUser || !formData.subject || !formData.message) {
      toast({
        title: 'Missing Information',
        description: 'Please select a recipient and fill in subject and message.',
        variant: 'destructive',
      });
      return;
    }

    // Replace placeholders in message
    let finalMessage = formData.message
      .replace('{tx_hash}', formData.txHash || '[Transaction Hash]')
      .replace('{prize}', '[Prize Details]')
      .replace('{amount}', '[Amount]')
      .replace('{collection_name}', '[Collection]')
      .replace('{rarity}', '[Rarity]');

    sendMessage({
      toWallet: selectedUser.wallet_address,
      subject: formData.subject,
      message: finalMessage,
      category: formData.category,
      priority: formData.priority,
      metadata: formData.txHash ? { tx_hash: formData.txHash } : {},
    });

    // Reset form after sending
    setSelectedUser(null);
    setFormData({
      subject: '',
      message: '',
      category: 'general',
      priority: 'normal',
      txHash: '',
    });
    setSelectedTemplate('custom');
  };

  const copyWallet = (wallet: string) => {
    navigator.clipboard.writeText(wallet);
    toast({ title: 'Copied!', description: 'Wallet address copied to clipboard' });
  };

  const formatWallet = (wallet: string) => `${wallet.slice(0, 6)}...${wallet.slice(-4)}`;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold mb-2 flex items-center gap-2">
          <Mail className="w-8 h-8 text-lumio-primary" />
          Send Message
        </h2>
        <p className="text-muted-foreground">
          Send private messages to users (raffle wins, reward claims, etc.)
        </p>
      </div>

      <Tabs defaultValue="compose" className="space-y-4">
        <TabsList>
          <TabsTrigger value="compose" className="gap-2">
            <MessageSquare className="w-4 h-4" />
            Compose
          </TabsTrigger>
          <TabsTrigger value="winners" className="gap-2">
            <Trophy className="w-4 h-4" />
            Raffle Winners
          </TabsTrigger>
          <TabsTrigger value="sent" className="gap-2">
            <Send className="w-4 h-4" />
            Sent Messages
          </TabsTrigger>
        </TabsList>

        <TabsContent value="compose">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recipient Selection */}
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5" />
                  Recipient
                </CardTitle>
                <CardDescription>Search for a user by wallet or display name</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="Search wallet or name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  />
                  <Button onClick={handleSearch} disabled={isSearching}>
                    {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  </Button>
                </div>

                {/* Selected User */}
                <AnimatePresence>
                  {selectedUser && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="p-4 rounded-lg bg-lumio-primary/10 border border-lumio-primary/30"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-lumio-primary">
                            {selectedUser.display_name || 'Anonymous'}
                          </p>
                          <p className="text-xs font-mono text-muted-foreground">
                            {formatWallet(selectedUser.wallet_address)}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            LP Balance: {selectedUser.lp_balance.toLocaleString()}
                          </p>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => setSelectedUser(null)}
                        >
                          ✕
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Search Results */}
                {searchResults.length > 0 && !selectedUser && (
                  <ScrollArea className="h-[300px]">
                    <div className="space-y-2">
                      {searchResults.map((user) => (
                        <Card
                          key={user.wallet_address}
                          className="cursor-pointer hover:bg-muted/50 transition-colors"
                          onClick={() => handleSelectUser(user)}
                        >
                          <CardContent className="p-3">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="font-medium">
                                  {user.display_name || 'Anonymous'}
                                </p>
                                <p className="text-xs font-mono text-muted-foreground">
                                  {formatWallet(user.wallet_address)}
                                </p>
                              </div>
                              <Badge variant="secondary">
                                {user.lp_balance.toLocaleString()} LP
                              </Badge>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>

            {/* Message Composer */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5" />
                  Message
                </CardTitle>
                <CardDescription>Compose your message or use a template</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Templates */}
                <div className="flex flex-wrap gap-2">
                  {MESSAGE_TEMPLATES.map((template) => (
                    <Button
                      key={template.id}
                      variant={selectedTemplate === template.id ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => handleSelectTemplate(template.id)}
                    >
                      {template.name}
                    </Button>
                  ))}
                </div>

                {/* Subject */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Subject</label>
                  <Input
                    placeholder="Message subject..."
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  />
                </div>

                {/* Message Body */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Message</label>
                  <Textarea
                    placeholder="Write your message..."
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    rows={8}
                    className="font-mono text-sm"
                  />
                </div>

                {/* Transaction Hash (for raffle/reward messages) */}
                {(formData.category === 'raffle_win' || formData.category === 'reward_claim') && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <ExternalLink className="w-4 h-4" />
                      Transaction Hash (optional)
                    </label>
                    <Input
                      placeholder="0x..."
                      value={formData.txHash}
                      onChange={(e) => setFormData({ ...formData, txHash: e.target.value })}
                      className="font-mono"
                    />
                  </div>
                )}

                {/* Category & Priority */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Category</label>
                    <Select
                      value={formData.category}
                      onValueChange={(value) => setFormData({ ...formData, category: value })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">General</SelectItem>
                        <SelectItem value="raffle_win">Raffle Win</SelectItem>
                        <SelectItem value="reward_claim">Reward Claim</SelectItem>
                        <SelectItem value="important">Important</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Priority</label>
                    <Select
                      value={formData.priority}
                      onValueChange={(value) => setFormData({ ...formData, priority: value })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="normal">Normal</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Send Button */}
                <Button
                  onClick={handleSend}
                  disabled={!selectedUser || !formData.subject || !formData.message || isSending}
                  className="w-full bg-gradient-to-r from-lumio-primary to-amber-500 hover:opacity-90"
                  size="lg"
                >
                  {isSending ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5 mr-2" />
                      Send Message
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Raffle Winners Tab */}
        <TabsContent value="winners">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-yellow-500" />
                Recent Raffle Winners
              </CardTitle>
              <CardDescription>
                Click on a winner to quickly compose a message with their prize details
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingWinners ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}
                </div>
              ) : raffleWinners && raffleWinners.length > 0 ? (
                <div className="space-y-3">
                  {raffleWinners.map((winner: any) => (
                    <Card
                      key={winner.id}
                      className="cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => handleSelectRaffleWinner(winner)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-yellow-500 to-amber-600 flex items-center justify-center">
                              <Trophy className="w-6 h-6 text-white" />
                            </div>
                            <div>
                              <p className="font-mono font-medium">
                                {formatWallet(winner.winner_wallet)}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {winner.raffles?.name || 'Weekly Raffle'} • Won with {winner.ticket_count} ticket(s)
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {format(new Date(winner.won_at), 'PPp')}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <Badge className="bg-yellow-500/20 text-yellow-500">
                              {winner.raffles?.g_token_prize 
                                ? `${winner.raffles.g_token_prize} G` 
                                : winner.raffles?.custom_prize || 'Prize'}
                            </Badge>
                            {winner.raffles?.claim_status && (
                              <Badge 
                                variant="outline" 
                                className={
                                  winner.raffles.claim_status === 'sent' 
                                    ? 'text-green-500 border-green-500/30 mt-1' 
                                    : 'text-orange-500 border-orange-500/30 mt-1'
                                }
                              >
                                {winner.raffles.claim_status === 'sent' ? (
                                  <><CheckCircle className="w-3 h-3 mr-1" /> Sent</>
                                ) : (
                                  <><Clock className="w-3 h-3 mr-1" /> {winner.raffles.claim_status}</>
                                )}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <Trophy className="w-12 h-12 mx-auto mb-4 opacity-30" />
                  <p>No raffle winners yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Sent Messages Tab */}
        <TabsContent value="sent">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="w-5 h-5" />
                Sent Messages
              </CardTitle>
              <CardDescription>History of messages you've sent</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingSentMessages ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}
                </div>
              ) : sentMessages.length > 0 ? (
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {sentMessages.map((msg) => (
                      <Card key={msg.id}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <Badge variant="outline" className="text-xs">
                                  To: {formatWallet(msg.to_wallet)}
                                </Badge>
                                <Badge 
                                  variant="secondary"
                                  className={
                                    msg.category === 'raffle_win' ? 'bg-yellow-500/20 text-yellow-500' :
                                    msg.category === 'reward_claim' ? 'bg-purple-500/20 text-purple-500' :
                                    'bg-gray-500/20 text-gray-400'
                                  }
                                >
                                  {msg.category}
                                </Badge>
                                {msg.is_read ? (
                                  <Badge variant="outline" className="text-green-500 border-green-500/30">
                                    <CheckCircle className="w-3 h-3 mr-1" /> Read
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-orange-500 border-orange-500/30">
                                    Unread
                                  </Badge>
                                )}
                              </div>
                              <h4 className="font-semibold">{msg.subject}</h4>
                              <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                                {msg.message}
                              </p>
                              <p className="text-xs text-muted-foreground mt-2">
                                <Clock className="w-3 h-3 inline mr-1" />
                                {format(new Date(msg.created_at), 'PPp')}
                              </p>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => copyWallet(msg.to_wallet)}
                            >
                              <Copy className="w-4 h-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <Mail className="w-12 h-12 mx-auto mb-4 opacity-30" />
                  <p>No messages sent yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
