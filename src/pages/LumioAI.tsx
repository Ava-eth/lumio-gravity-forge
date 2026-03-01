import { useState, useRef, useEffect, useCallback } from "react";
import {
  Send, Sparkles, User, Zap, Plus, Clock, ArrowLeftRight,
  ArrowLeft, Bot, Headphones, MessageCircle, Lock
} from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useWallet } from "@/hooks/useWallet";
import { WalletSwitcher } from "@/components/ui/wallet-switcher";
import ReactMarkdown from "react-markdown";

const DAILY_CREDITS = 10;

function getCredits(walletAddress: string): number {
  const key = `lumio_ai_credits_${walletAddress}`;
  try {
    const stored = localStorage.getItem(key);
    const today = new Date().toDateString();
    if (!stored) {
      localStorage.setItem(key, JSON.stringify({ credits: DAILY_CREDITS, date: today }));
      return DAILY_CREDITS;
    }
    const data = JSON.parse(stored);
    if (data.date !== today) {
      localStorage.setItem(key, JSON.stringify({ credits: DAILY_CREDITS, date: today }));
      return DAILY_CREDITS;
    }
    return typeof data.credits === "number" ? data.credits : DAILY_CREDITS;
  } catch {
    return DAILY_CREDITS;
  }
}

function deductCredit(walletAddress: string): number {
  const key = `lumio_ai_credits_${walletAddress}`;
  const current = getCredits(walletAddress);
  const next = Math.max(0, current - 1);
  localStorage.setItem(key, JSON.stringify({ credits: next, date: new Date().toDateString() }));
  return next;
}

type Mode = "chitchat" | "support" | "agent";

interface Message {
  id: string;
  role: "assistant" | "user";
  content: string;
}

const MODE_CONFIG: Record<Mode, { label: string; icon: React.ElementType; description: string; welcome: string; available: boolean }> = {
  chitchat: {
    label: "Chitchat",
    icon: MessageCircle,
    description: "Casual conversation",
    available: true,
    welcome: `Hey! 👋 I'm **Lumio AI** — your market co-pilot.\n\nFeel free to ask me about anything on Lumio:\n\n- 🎨 **Collections & NFTs** — browse, mint, trade\n- 🚀 **Launchpad** — tokens, presales, vesting\n- 🎮 **Games & Staking** — earn Lumio Points\n- 🏆 **Top Traders & Rewards** — leaderboards, mystery boxes\n- 💡 **Anything else** — just ask!`,
  },
  support: {
    label: "Support",
    icon: Headphones,
    description: "Platform help & guides",
    available: true,
    welcome: `Hi! I'm your **Lumio Support Agent**.\n\nI'll help you navigate the platform and solve issues step by step:\n\n- 🔧 **Troubleshooting** — transactions, listings, errors\n- 📖 **How-to guides** — create, mint, list, trade\n- 💬 **Policies** — verification, collection rules\n- 🛠️ **Account** — wallet, profile, settings`,
  },
  agent: {
    label: "Agent",
    icon: Bot,
    description: "Autonomous actions",
    available: false,
    welcome: ``,
  },
};

export default function LumioAI() {
  const { isConnected, user } = useWallet();
  const navigate = useNavigate();

  const [mode, setMode] = useState<Mode>("chitchat");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [credits, setCredits] = useState(DAILY_CREDITS);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Init credits from localStorage
  useEffect(() => {
    if (user?.wallet_address) {
      setCredits(getCredits(user.wallet_address));
    }
  }, [user?.wallet_address]);

  // Set welcome message when mode changes
  useEffect(() => {
    const cfg = MODE_CONFIG[mode];
    if (cfg.available) {
      setMessages([{ id: "welcome", role: "assistant", content: cfg.welcome }]);
      setInput("");
    }
  }, [mode]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Wallet gate
  if (!isConnected) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-orange-500 px-4 text-center">
        <div className="h-20 w-20 rounded-2xl bg-white/20 flex items-center justify-center mx-auto mb-6">
          <Sparkles className="h-10 w-10 text-white" />
        </div>
        <h1 className="text-3xl font-bold text-white mb-2">Lumio AI</h1>
        <p className="text-white/80 text-lg mb-1">Your intelligent marketplace co-pilot</p>
        <p className="text-white/55 text-sm mb-8 max-w-sm">
          Connect your wallet to access Lumio AI. You'll receive <strong className="text-white">10 free credits daily</strong> during the beta.
        </p>
        <WalletSwitcher
          variant="secondary"
          size="lg"
          className="bg-white text-orange-500 hover:bg-white/90 font-semibold px-8 mb-4"
        />
        <button
          onClick={() => navigate(-1)}
          className="text-white/50 text-sm hover:text-white transition-colors"
        >
          ← Go back
        </button>
      </div>
    );
  }

  const sendMessage = async (content?: string) => {
    const trimmed = (content || input).trim();
    if (!trimmed || isLoading || credits <= 0) return;

    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    const newCredits = deductCredit(user?.wallet_address || "");
    setCredits(newCredits);

    try {
      const history = [...messages.filter((m) => m.id !== "welcome"), userMsg]
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.content }));

      const { data, error } = await supabase.functions.invoke("lumio-ai-chat", {
        body: { messages: history, mode },
      });

      if (error) throw error;

      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "assistant", content: data.reply || "Hmm, I couldn't process that. Try again?" },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "assistant", content: "Oops! Something went wrong. Please try again. 🔧" },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const startNewChat = () => {
    const cfg = MODE_CONFIG[mode];
    setMessages([{ id: "welcome", role: "assistant", content: cfg.welcome }]);
    setInput("");
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  return (
    <div className="min-h-screen flex bg-orange-500" style={{ fontFamily: "Realtime Text, system-ui, sans-serif" }}>
      {/* ── Sidebar ── */}
      <div className="hidden md:flex w-60 shrink-0 flex-col bg-orange-600">
        {/* Logo + back */}
        <div className="px-4 pt-5 pb-4 border-b border-white/10">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 mb-4 text-white/50 hover:text-white/80 transition-colors text-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-white/20 flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-white text-base">Lumio AI</span>
          </div>
          <span className="mt-1 inline-block text-[10px] text-white/50 bg-white/10 rounded px-1.5 py-0.5">
            ✨ beta
          </span>
        </div>

        {/* New Chat */}
        <div className="px-3 pt-3">
          <button
            onClick={startNewChat}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 transition-colors text-white font-medium text-sm"
          >
            <Plus className="h-4 w-4" />
            New Chat
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 mt-2 space-y-0.5">
          <button className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/10 transition-colors text-white/60 hover:text-white text-sm">
            <Clock className="h-4 w-4" />
            History
          </button>
          <button className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/10 transition-colors text-white/60 hover:text-white text-sm">
            <ArrowLeftRight className="h-4 w-4" />
            Transactions
          </button>
        </nav>

        {/* Bottom: Top Up */}
        <div className="p-3 border-t border-white/10">
          <button className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-white text-orange-600 hover:bg-white/90 transition-colors font-semibold text-sm">
            <Zap className="h-4 w-4" />
            Top Up Credits
          </button>
          <p className="text-white/35 text-[10px] text-center mt-2">Free during beta · 10/day</p>
        </div>
      </div>

      {/* ── Main Area ── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          {/* Mobile: back arrow */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="md:hidden h-8 w-8 rounded-lg bg-white/15 flex items-center justify-center hover:bg-white/25 transition-colors"
            >
              <ArrowLeft className="h-4 w-4 text-white" />
            </button>

            {/* Mode tabs */}
            <div className="flex items-center gap-1 bg-white/10 rounded-xl p-1">
              {(Object.entries(MODE_CONFIG) as [Mode, typeof MODE_CONFIG[Mode]][]).map(([key, cfg]) => (
                <button
                  key={key}
                  onClick={() => cfg.available && setMode(key)}
                  disabled={!cfg.available}
                  title={!cfg.available ? "Coming soon" : cfg.description}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all select-none",
                    mode === key && cfg.available ? "bg-white text-orange-500 shadow-sm" : "text-white/70 hover:text-white",
                    !cfg.available && "cursor-not-allowed opacity-50"
                  )}
                >
                  <cfg.icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{cfg.label}</span>
                  {!cfg.available && (
                    <span className="text-[9px] bg-white/20 text-white rounded px-1 py-0.5 leading-none hidden sm:inline">
                      Soon
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Right: credits + mobile new-chat */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white/15 rounded-lg px-2.5 py-1.5">
              <Zap className="h-3.5 w-3.5 text-white" />
              <span className="text-white text-sm font-semibold">{credits}</span>
              <span className="text-white/45 text-xs">/{DAILY_CREDITS}</span>
            </div>
            <button
              onClick={startNewChat}
              className="md:hidden h-8 w-8 rounded-lg bg-white/15 flex items-center justify-center hover:bg-white/25 transition-colors"
            >
              <Plus className="h-4 w-4 text-white" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex gap-3 items-start max-w-2xl",
                msg.role === "user" ? "ml-auto flex-row-reverse" : ""
              )}
            >
              <div
                className={cn(
                  "h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5",
                  msg.role === "assistant" ? "bg-white/20" : "bg-white/30"
                )}
              >
                {msg.role === "assistant"
                  ? <Sparkles className="h-4 w-4 text-white" />
                  : <User className="h-4 w-4 text-white" />}
              </div>
              <div
                className={cn(
                  "rounded-2xl px-4 py-3 text-sm leading-relaxed max-w-[85%]",
                  msg.role === "user"
                    ? "bg-white text-orange-600 font-medium rounded-tr-md"
                    : "bg-white/15 text-white border border-white/20 rounded-tl-md"
                )}
              >
                {msg.role === "assistant" ? (
                  <div className="prose prose-sm max-w-none [&_*]:text-white [&_strong]:font-bold [&_p]:mb-2 [&_ul]:mb-2 [&_ol]:mb-2 [&_li]:mb-0.5 [&_h1]:text-base [&_h2]:text-sm [&_h3]:text-sm">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                ) : msg.content}
              </div>
            </div>
          ))}

          {/* Typing indicator */}
          {isLoading && (
            <div className="flex gap-3 items-start max-w-2xl">
              <div className="h-8 w-8 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                <Sparkles className="h-4 w-4 text-white animate-pulse" />
              </div>
              <div className="bg-white/15 border border-white/20 rounded-2xl rounded-tl-md px-4 py-3">
                <div className="flex gap-1.5 items-center">
                  {[0, 150, 300].map((d) => (
                    <span
                      key={d}
                      className="h-2 w-2 bg-white/60 rounded-full animate-bounce"
                      style={{ animationDelay: `${d}ms` }}
                    />
                  ))}
                  <span className="text-xs text-white/50 ml-2">Thinking...</span>
                </div>
              </div>
            </div>
          )}

          {/* No credits notice */}
          {credits === 0 && (
            <div className="max-w-2xl mx-auto text-center p-4 bg-white/10 rounded-2xl border border-white/20">
              <Zap className="h-5 w-5 text-white mx-auto mb-2" />
              <p className="text-white font-semibold text-sm">No credits remaining</p>
              <p className="text-white/55 text-xs mt-1">Daily credits reset at midnight. Top up for unlimited access.</p>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="px-4 py-4 border-t border-white/10">
          <div className="max-w-2xl mx-auto">
            {credits === 0 ? (
              <div className="flex items-center gap-3 bg-white/10 border border-white/20 rounded-2xl px-4 py-3">
                <Lock className="h-4 w-4 text-white/40 shrink-0" />
                <span className="text-white/40 text-sm">Credits exhausted — resets daily at midnight</span>
              </div>
            ) : (
              <div className="flex items-end gap-3 bg-white/15 border border-white/20 rounded-2xl px-4 py-3 focus-within:bg-white/20 focus-within:border-white/40 transition-all">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Ask Lumio AI (${MODE_CONFIG[mode].description.toLowerCase()})...`}
                  disabled={isLoading}
                  rows={1}
                  className="flex-1 bg-transparent border-none resize-none text-sm text-white placeholder:text-white/40 focus:outline-none disabled:opacity-50 min-h-[20px] max-h-[120px]"
                  onInput={(e) => {
                    const t = e.target as HTMLTextAreaElement;
                    t.style.height = "auto";
                    t.style.height = Math.min(t.scrollHeight, 120) + "px";
                  }}
                />
                <button
                  onClick={() => sendMessage()}
                  disabled={!input.trim() || isLoading}
                  className="h-9 w-9 rounded-xl bg-white text-orange-500 flex items-center justify-center hover:bg-white/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all shrink-0 font-medium"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            )}
            <p className="text-white/25 text-[10px] mt-2 text-center">
              Lumio AI is your marketplace co-pilot — always verify important actions on-chain.
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}

{
  title: "Metadata & Traits",
  description: "Trait structures, rarity, images at scale",
  icon: ImageIcon,
  color: "text-purple-400"
},
{
  title: "Collection Deploy",
  description: "Secure on-chain deployment",
  icon: Rocket,
  color: "text-emerald-400"
},
{
  title: "Post-Mint Management",
  description: "Reveals, refreshes, updates",
  icon: RefreshCw,
  color: "text-blue-400"
},
{
  title: "Launchpad Guidance",
  description: "Token creation, presales, vesting",
  icon: Zap,
  color: "text-yellow-400"
},
{
  title: "Support & Moderation",
  description: "Onboarding, help, policy guidance",
  icon: HelpCircle,
  color: "text-pink-400"
}];


export default function LumioAI() {
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showCapabilities, setShowCapabilities] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const navigate = useNavigate();

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const sendMessage = async (content?: string) => {
    const trimmed = (content || input).trim();
    if (!trimmed || isLoading) return;

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);
    setShowCapabilities(false);

    try {
      const history = [...messages.filter((m) => m.id !== "welcome"), userMsg].
      slice(-12).
      map((m) => ({ role: m.role, content: m.content }));

      const { data, error } = await supabase.functions.invoke("lumio-ai-chat", {
        body: { messages: history }
      });

      if (error) throw error;

      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: data.reply || "Hmm, I couldn't process that. Try again?"
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      console.error("AI Chat error:", err);
      setMessages((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "Oops! Something went wrong. Please try again in a moment. 🔧"
      }]
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearChat = () => {
    setMessages([WELCOME_MESSAGE]);
    setShowCapabilities(true);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <div className="flex-1 flex flex-col max-w-6xl mx-auto w-full">
        {/* Header */}
        <div className="border-b border-border px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate(-1)}
                className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center hover:bg-muted/80 transition-colors">

                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-orange-500 via-pink-500 to-violet-500 flex items-center justify-center">
                    <Sparkles className="h-5 w-5 text-white" />
                  </div>
                  <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 border-2 border-background" />
                </div>
                <div>
                  <h1 className="text-lg font-bold flex items-center gap-1.5">Market Agent




                  </h1>
                  <p className="text-xs text-muted-foreground">
                    Your intelligent marketplace co-pilot
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={clearChat}
                className="text-xs text-muted-foreground hover:text-foreground">

                <RefreshCw className="h-3.5 w-3.5 mr-1" />
                New Chat
              </Button>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* Chat Area */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
              {messages.map((msg) =>
              <div
                key={msg.id}
                className={cn(
                  "flex gap-3 items-start max-w-3xl",
                  msg.role === "user" ? "ml-auto flex-row-reverse" : ""
                )}>

                  {/* Avatar */}
                  <div
                  className={cn(
                    "h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5",
                    msg.role === "assistant" ?
                    "bg-gradient-to-br from-orange-500/20 to-pink-500/20 border border-orange-500/30" :
                    "bg-muted border border-border"
                  )}>

                    {msg.role === "assistant" ?
                  <Sparkles className="h-4 w-4 text-lumio-primary" /> :

                  <User className="h-4 w-4 text-muted-foreground" />
                  }
                  </div>

                  {/* Message */}
                  <div
                  className={cn(
                    "rounded-2xl px-4 py-3 text-sm leading-relaxed max-w-[85%]",
                    msg.role === "user" ?
                    "bg-lumio-primary text-background rounded-tr-md" :
                    "bg-muted/50 border border-border text-foreground rounded-tl-md"
                  )}>

                    {msg.role === "assistant" ?
                  <div className="prose prose-sm prose-invert max-w-none [&_strong]:text-lumio-primary [&_h1]:text-base [&_h2]:text-sm [&_h3]:text-sm [&_p]:mb-2 [&_ul]:mb-2 [&_ol]:mb-2 [&_li]:mb-0.5">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div> :

                  msg.content
                  }
                  </div>
                </div>
              )}

              {/* Typing indicator */}
              {isLoading &&
              <div className="flex gap-3 items-start max-w-3xl">
                  <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-orange-500/20 to-pink-500/20 border border-orange-500/30 flex items-center justify-center shrink-0">
                    <Sparkles className="h-4 w-4 text-lumio-primary animate-pulse" />
                  </div>
                  <div className="bg-muted/50 border border-border rounded-2xl rounded-tl-md px-4 py-3">
                    <div className="flex gap-1.5 items-center">
                      <span className="h-2 w-2 bg-lumio-primary/60 rounded-full animate-bounce [animation-delay:0ms]" />
                      <span className="h-2 w-2 bg-lumio-primary/60 rounded-full animate-bounce [animation-delay:150ms]" />
                      <span className="h-2 w-2 bg-lumio-primary/60 rounded-full animate-bounce [animation-delay:300ms]" />
                      <span className="text-xs text-muted-foreground ml-2">Thinking...</span>
                    </div>
                  </div>
                </div>
              }

              {/* Quick Actions (shown when capabilities visible) */}
              {showCapabilities && messages.length <= 1 &&
              <div className="max-w-3xl space-y-4 pt-2">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                    Quick actions
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {QUICK_ACTIONS.map((action) =>
                  <button
                    key={action.label}
                    onClick={() => sendMessage(action.label)}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl border border-border bg-muted/30 hover:bg-muted/60 hover:border-lumio-primary/30 transition-all text-left group">

                        <action.icon className="h-4 w-4 text-muted-foreground group-hover:text-lumio-primary transition-colors shrink-0" />
                        <span className="text-sm text-foreground/80 group-hover:text-foreground transition-colors">
                          {action.label}
                        </span>
                        <ChevronRight className="h-3 w-3 text-muted-foreground ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                  )}
                  </div>
                </div>
              }

              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="border-t border-border px-4 sm:px-6 py-4">
              <div className="max-w-3xl mx-auto">
                <div className="flex items-end gap-3 bg-muted/40 border border-border rounded-2xl px-4 py-3 focus-within:border-lumio-primary/50 focus-within:ring-1 focus-within:ring-lumio-primary/20 transition-all">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask Lumio AI anything..."
                    disabled={isLoading}
                    rows={1}
                    className="flex-1 bg-transparent border-none resize-none text-sm text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50 min-h-[20px] max-h-[120px]"
                    style={{ height: "auto" }}
                    onInput={(e) => {
                      const target = e.target as HTMLTextAreaElement;
                      target.style.height = "auto";
                      target.style.height = Math.min(target.scrollHeight, 120) + "px";
                    }} />

                  <Button
                    size="sm"
                    onClick={() => sendMessage()}
                    disabled={!input.trim() || isLoading}
                    className="h-9 w-9 rounded-xl p-0 bg-gradient-to-br from-lumio-primary to-orange-600 hover:from-lumio-primary/90 hover:to-orange-600/90 text-background shrink-0">

                    <Send className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-[10px] text-muted-foreground mt-2 text-center">
                  Lumio AI is your marketplace co-pilot. It doesn't act independently — you're always in control.
                </p>
              </div>
            </div>
          </div>

          {/* Sidebar — Capabilities (Desktop Only) */}
          <div className="hidden lg:block w-72 border-l border-border overflow-y-auto">
            












































































          </div>
        </div>
      </div>
    </div>);

}