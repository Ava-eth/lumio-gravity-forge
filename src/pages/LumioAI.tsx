import { useState, useRef, useEffect, useCallback } from "react";
import {
  Send, Sparkles, User, Zap, Paintbrush, Rocket, RefreshCw,
  Shield, HelpCircle, BookOpen, Settings, ChevronRight, ArrowLeft,
  Coins, Layers, Image as ImageIcon, FileJson, Globe, MessageSquare,
  Bot, Wand2, BarChart3
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import logo from "@/assets/logo.png";
import ReactMarkdown from "react-markdown";

interface Message {
  id: string;
  role: "assistant" | "user";
  content: string;
}

const WELCOME_MESSAGE: Message = {
  id: "welcome",
  role: "assistant",
  content: `Hey! 👋 I'm **Lumio AI** — your Market Agent.

I can help you with:
- 🎨 **Mint & Deploy** — Configure supply, pricing, and deploy collections
- 🖼️ **Metadata & Traits** — Generate structures, calculate rarity
- 📊 **Collection Management** — Updates, reveals, refreshes
- 🚀 **Launchpad** — Token creation, presales, escrow
- 💡 **Platform Guide** — How everything works on Lumio

Just ask me anything in plain English.`,
};

const QUICK_ACTIONS = [
  { label: "How to create a collection?", icon: Paintbrush },
  { label: "Deploy a token on Launchpad", icon: Rocket },
  { label: "What are Lumio Points?", icon: Coins },
  { label: "How does NFT staking work?", icon: Layers },
  { label: "Help with metadata format", icon: FileJson },
  { label: "Explain the escrow system", icon: Shield },
];

const CAPABILITIES = [
  {
    title: "Mint Configuration",
    description: "Supply, pricing, multi-phase schedules",
    icon: Settings,
    color: "text-orange-400",
  },
  {
    title: "Metadata & Traits",
    description: "Trait structures, rarity, images at scale",
    icon: ImageIcon,
    color: "text-purple-400",
  },
  {
    title: "Collection Deploy",
    description: "Secure on-chain deployment",
    icon: Rocket,
    color: "text-emerald-400",
  },
  {
    title: "Post-Mint Management",
    description: "Reveals, refreshes, updates",
    icon: RefreshCw,
    color: "text-blue-400",
  },
  {
    title: "Launchpad Guidance",
    description: "Token creation, presales, vesting",
    icon: Zap,
    color: "text-yellow-400",
  },
  {
    title: "Support & Moderation",
    description: "Onboarding, help, policy guidance",
    icon: HelpCircle,
    color: "text-pink-400",
  },
];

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
      content: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);
    setShowCapabilities(false);

    try {
      const history = [...messages.filter((m) => m.id !== "welcome"), userMsg]
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.content }));

      const { data, error } = await supabase.functions.invoke("lumio-ai-chat", {
        body: { messages: history },
      });

      if (error) throw error;

      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: data.reply || "Hmm, I couldn't process that. Try again?",
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      console.error("AI Chat error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Oops! Something went wrong. Please try again in a moment. 🔧",
        },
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
                className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center hover:bg-muted/80 transition-colors"
              >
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
                  <h1 className="text-lg font-bold flex items-center gap-1.5">
                    Lumio AI
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-medium">
                      Market Agent
                    </Badge>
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
                className="text-xs text-muted-foreground hover:text-foreground"
              >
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
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    "flex gap-3 items-start max-w-3xl",
                    msg.role === "user" ? "ml-auto flex-row-reverse" : ""
                  )}
                >
                  {/* Avatar */}
                  <div
                    className={cn(
                      "h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5",
                      msg.role === "assistant"
                        ? "bg-gradient-to-br from-orange-500/20 to-pink-500/20 border border-orange-500/30"
                        : "bg-muted border border-border"
                    )}
                  >
                    {msg.role === "assistant" ? (
                      <Sparkles className="h-4 w-4 text-lumio-primary" />
                    ) : (
                      <User className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>

                  {/* Message */}
                  <div
                    className={cn(
                      "rounded-2xl px-4 py-3 text-sm leading-relaxed max-w-[85%]",
                      msg.role === "user"
                        ? "bg-lumio-primary text-background rounded-tr-md"
                        : "bg-muted/50 border border-border text-foreground rounded-tl-md"
                    )}
                  >
                    {msg.role === "assistant" ? (
                      <div className="prose prose-sm prose-invert max-w-none [&_strong]:text-lumio-primary [&_h1]:text-base [&_h2]:text-sm [&_h3]:text-sm [&_p]:mb-2 [&_ul]:mb-2 [&_ol]:mb-2 [&_li]:mb-0.5">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    ) : (
                      msg.content
                    )}
                  </div>
                </div>
              ))}

              {/* Typing indicator */}
              {isLoading && (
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
              )}

              {/* Quick Actions (shown when capabilities visible) */}
              {showCapabilities && messages.length <= 1 && (
                <div className="max-w-3xl space-y-4 pt-2">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                    Quick actions
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {QUICK_ACTIONS.map((action) => (
                      <button
                        key={action.label}
                        onClick={() => sendMessage(action.label)}
                        className="flex items-center gap-3 px-4 py-3 rounded-xl border border-border bg-muted/30 hover:bg-muted/60 hover:border-lumio-primary/30 transition-all text-left group"
                      >
                        <action.icon className="h-4 w-4 text-muted-foreground group-hover:text-lumio-primary transition-colors shrink-0" />
                        <span className="text-sm text-foreground/80 group-hover:text-foreground transition-colors">
                          {action.label}
                        </span>
                        <ChevronRight className="h-3 w-3 text-muted-foreground ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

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
                    }}
                  />
                  <Button
                    size="sm"
                    onClick={() => sendMessage()}
                    disabled={!input.trim() || isLoading}
                    className="h-9 w-9 rounded-xl p-0 bg-gradient-to-br from-lumio-primary to-orange-600 hover:from-lumio-primary/90 hover:to-orange-600/90 text-background shrink-0"
                  >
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
            <div className="p-4 space-y-4">
              <div className="flex items-center gap-2">
                <Wand2 className="h-4 w-4 text-lumio-primary" />
                <h3 className="text-sm font-semibold">Capabilities</h3>
              </div>

              <div className="space-y-2">
                {CAPABILITIES.map((cap) => (
                  <div
                    key={cap.title}
                    className="rounded-xl border border-border bg-muted/20 p-3 hover:bg-muted/40 transition-colors cursor-default"
                  >
                    <div className="flex items-start gap-2.5">
                      <cap.icon className={cn("h-4 w-4 mt-0.5 shrink-0", cap.color)} />
                      <div>
                        <p className="text-xs font-medium text-foreground">{cap.title}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          {cap.description}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Stats */}
              <div className="border-t border-border pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  <h3 className="text-sm font-semibold">Agent Status</h3>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Model</span>
                    <Badge variant="outline" className="text-[10px] font-mono">
                      Gemini 3 Flash
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Status</span>
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Online
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Networks</span>
                    <span className="text-foreground">Gravity · Base</span>
                  </div>
                </div>
              </div>

              {/* Links */}
              <div className="border-t border-border pt-4 space-y-1.5">
                <button
                  onClick={() => navigate("/guide")}
                  className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors w-full"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Creator Guide
                </button>
                <button
                  onClick={() => navigate("/launchpad")}
                  className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors w-full"
                >
                  <Rocket className="h-3.5 w-3.5" />
                  Launchpad
                </button>
                <button
                  onClick={() => navigate("/contact")}
                  className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors w-full"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Contact Support
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
