import { useState, useRef, useEffect, useCallback } from "react";
import {
  Send, Sparkles, User, Zap, Plus,
  ArrowLeft, Bot, Headphones, MessageCircle, Lock,
  Menu, Settings, ChevronDown, Pencil, X,
  Clock, ArrowLeftRight, Crown, Gift
} from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useWallet } from "@/hooks/useWallet";
import { WalletSwitcher } from "@/components/ui/wallet-switcher";

/* ─────────── Credits ─────────── */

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

/* ─────────── Types & Config ─────────── */

type Mode = "chitchat" | "support" | "agent";

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
}

const MODE_CONFIG: Record<
  Mode,
  { label: string; icon: React.ElementType; description: string; available: boolean }
> = {
  chitchat: { label: "Chitchat", icon: MessageCircle, description: "Casual conversation", available: true },
  support: { label: "Support", icon: Headphones, description: "Platform help & guides", available: true },
  agent: { label: "Agent", icon: Bot, description: "Autonomous actions", available: false },
};

const QUICK_ACTIONS = [
  { label: "Browse Collections", emoji: "🎨", prompt: "What are the most popular NFT collections on Lumio right now?" },
  { label: "Mint an NFT", emoji: "🚀", prompt: "How do I create and mint an NFT on Lumio?" },
  { label: "Check Portfolio", emoji: "📊", prompt: "How do I view and manage my NFT portfolio?" },
  { label: "Top Traders", emoji: "🏆", prompt: "Tell me about the top traders and leaderboard on Lumio" },
  { label: "List for Sale", emoji: "💰", prompt: "How do I list my NFT for sale on the Lumio Marketplace?" },
  { label: "Earn Points", emoji: "🎮", prompt: "How can I earn Lumio Points through games and staking?" },
];

/* ─────────── Simple Markdown (no external dep) ─────────── */

function SimpleMarkdown({ content, className }: { content: string; className?: string }) {
  const html = content
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer" class="underline text-orange-600 hover:text-orange-700">$1</a>'
    )
    .replace(/`([^`]+)`/g, '<code class="bg-orange-50 text-orange-700 px-1 py-0.5 rounded text-[13px]">$1</code>')
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/\n\n/g, '</p><p class="mb-2">')
    .replace(/\n- (.*)/g, '<li class="ml-4 list-disc mb-1">$1</li>')
    .replace(/\n\* (.*)/g, '<li class="ml-4 list-disc mb-1">$1</li>')
    .replace(/\n(\d+)\. (.*)/g, '<li class="ml-4 list-decimal mb-1">$2</li>')
    .replace(/\n/g, "<br />");

  return (
    <div
      className={cn("[&_strong]:font-semibold [&_li]:text-sm [&_a]:underline", className)}
      dangerouslySetInnerHTML={{ __html: `<p class="mb-2">${html}</p>` }}
    />
  );
}

/* ─────────── Component ─────────── */

export default function LumioAI() {
  const { isConnected, user } = useWallet();
  const navigate = useNavigate();

  const [mode, setMode] = useState<Mode>("chitchat");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [credits, setCredits] = useState(DAILY_CREDITS);
  const [showModeMenu, setShowModeMenu] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const modeMenuRef = useRef<HTMLDivElement>(null);

  const hasConversation = messages.length > 0;
  const displayName = user?.display_name || user?.wallet_address?.slice(0, 6) || "there";

  /* Effects */
  useEffect(() => {
    if (user?.wallet_address) setCredits(getCredits(user.wallet_address));
  }, [user?.wallet_address]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (modeMenuRef.current && !modeMenuRef.current.contains(e.target as Node)) {
        setShowModeMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  /* ── Wallet gate ── */
  if (!isConnected) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-orange-500 px-4 text-center">
        <div className="h-20 w-20 rounded-2xl bg-white/20 flex items-center justify-center mx-auto mb-6">
          <Sparkles className="h-10 w-10 text-white" />
        </div>
        <h1 className="text-3xl font-bold text-white mb-2">Lumio AI</h1>
        <p className="text-white/80 text-lg mb-1">Your intelligent marketplace co-pilot</p>
        <p className="text-white/55 text-sm mb-8 max-w-sm">
          Connect your wallet to access Lumio AI. You&apos;ll receive{" "}
          <strong className="text-white">10 free credits daily</strong> during the beta.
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

  /* ── Handlers ── */
  const sendMessage = async (content?: string) => {
    const trimmed = (content || input).trim();
    if (!trimmed || isLoading || credits <= 0) return;

    const userMsg: ChatMessage = { id: crypto.randomUUID(), role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    const newCredits = deductCredit(user?.wallet_address || "");
    setCredits(newCredits);

    try {
      const history = [...messages, userMsg]
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.content }));

      const { data, error } = await supabase.functions.invoke("lumio-ai-chat", {
        body: { messages: history, mode },
      });

      if (error) throw error;

      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.reply || "Hmm, I couldn't process that. Try again?",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Oops! Something went wrong. Please try again. 🔧",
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

  const startNewChat = () => {
    setMessages([]);
    setInput("");
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  /* ── Shared render helpers (NOT components — plain JSX to preserve refs/focus) ── */

  const CurrentModeIcon = MODE_CONFIG[mode].icon;

  const renderModeSelector = () => (
    <div ref={modeMenuRef} className="relative">
      <button
        onClick={() => setShowModeMenu(!showModeMenu)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 text-sm transition-colors"
      >
        <CurrentModeIcon className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{MODE_CONFIG[mode].label}</span>
        <ChevronDown className={cn("h-3 w-3 transition-transform", showModeMenu && "rotate-180")} />
      </button>

      {showModeMenu && (
        <div className="absolute bottom-full left-0 mb-2 bg-white rounded-xl shadow-lg border border-gray-200 py-1.5 min-w-[200px] z-50">
          {(Object.entries(MODE_CONFIG) as [Mode, (typeof MODE_CONFIG)[Mode]][]).map(([key, cfg]) => (
            <button
              key={key}
              disabled={!cfg.available}
              onClick={() => {
                if (cfg.available) {
                  setMode(key);
                  setShowModeMenu(false);
                }
              }}
              className={cn(
                "w-full text-left px-3 py-2 flex items-center gap-3 text-sm transition-colors",
                cfg.available
                  ? "hover:bg-orange-50 text-gray-700"
                  : "opacity-50 cursor-not-allowed text-gray-400",
                mode === key && cfg.available && "bg-orange-50 text-orange-600"
              )}
            >
              <cfg.icon className="h-4 w-4 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-medium">{cfg.label}</div>
                <div className="text-xs text-gray-400">{cfg.description}</div>
              </div>
              {!cfg.available && (
                <span className="text-[10px] bg-gray-100 text-gray-500 rounded px-1.5 py-0.5 shrink-0">
                  Soon
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const renderInputBar = (landing: boolean) => {
    if (credits === 0) {
      return (
        <div
          className={cn(
            "flex items-center gap-3 rounded-3xl px-5 py-4 border",
            landing ? "bg-white border-orange-200/60 shadow-sm" : "bg-white border-gray-200 shadow-sm"
          )}
        >
          <Lock className="h-4 w-4 text-gray-400 shrink-0" />
          <span className="text-gray-400 text-sm">Credits exhausted — resets daily at midnight</span>
        </div>
      );
    }

    return (
      <div
        className={cn(
          "rounded-3xl border overflow-hidden transition-all",
          landing
            ? "bg-white border-orange-200/60 shadow-sm focus-within:shadow-md focus-within:border-orange-300"
            : "bg-white border-gray-200 shadow-sm focus-within:shadow-md focus-within:border-orange-300"
        )}
      >
        <div className={cn("px-5", landing ? "pt-5 pb-2" : "pt-4 pb-1.5")}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask Lumio AI..."
            disabled={isLoading}
            rows={1}
            className={cn(
              "w-full bg-transparent border-none resize-none text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-0 outline-none ring-0 disabled:opacity-50",
              landing ? "text-base min-h-[28px] max-h-[120px]" : "text-sm min-h-[20px] max-h-[100px]"
            )}
            onInput={(e) => {
              const t = e.target as HTMLTextAreaElement;
              t.style.height = "auto";
              t.style.height = Math.min(t.scrollHeight, landing ? 120 : 100) + "px";
            }}
          />
        </div>
        <div className="flex items-center justify-between px-3 pb-3">
          <div className="flex items-center gap-1.5">
            <button
              className="h-8 w-8 rounded-full hover:bg-gray-100 flex items-center justify-center transition-colors"
              title="Attach (coming soon)"
              disabled
            >
              <Plus className="h-4 w-4 text-gray-400" />
            </button>
            {renderModeSelector()}
          </div>
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || isLoading}
            className={cn(
              "h-9 w-9 rounded-full flex items-center justify-center transition-all shrink-0",
              input.trim() && !isLoading
                ? "bg-orange-500 text-white hover:bg-orange-600 shadow-sm"
                : "bg-gray-100 text-gray-400 cursor-not-allowed"
            )}
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  };

  /* ── Render ── */
  return (
    <div className="min-h-screen bg-orange-50 flex relative">
      {/* ── Sidebar overlay (mobile) ── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Sidebar ── */}
      <div
        className={cn(
          "fixed md:relative z-50 md:z-auto top-0 left-0 h-full flex flex-col bg-white border-r border-gray-200/80 transition-all duration-300 ease-in-out",
          sidebarOpen ? "w-64 translate-x-0" : "w-0 md:w-[52px] -translate-x-full md:translate-x-0"
        )}
      >
        {/* Collapsed rail (desktop, sidebar closed) */}
        <div className={cn("flex-col items-center py-3 gap-1", sidebarOpen ? "hidden" : "hidden md:flex")}>
          <button
            onClick={() => setSidebarOpen(true)}
            className="h-10 w-10 rounded-full hover:bg-orange-100 flex items-center justify-center transition-colors"
            title="Expand menu"
          >
            <Menu className="h-5 w-5 text-gray-500" />
          </button>
          <button
            onClick={startNewChat}
            className="h-10 w-10 rounded-full hover:bg-orange-100 flex items-center justify-center transition-colors"
            title="New chat"
          >
            <Pencil className="h-[18px] w-[18px] text-gray-500" />
          </button>
          <div className="flex-1" />
          <button
            className="h-10 w-10 rounded-full hover:bg-orange-100 flex items-center justify-center transition-colors"
            title="Settings"
          >
            <Settings className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {/* Expanded sidebar */}
        <div className={cn("flex-col h-full overflow-hidden", sidebarOpen ? "flex w-64" : "hidden")}>
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-orange-100 flex items-center justify-center">
                <Sparkles className="h-4 w-4 text-orange-500" />
              </div>
              <span className="font-bold text-gray-800 text-base">Lumio AI</span>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="h-8 w-8 rounded-full hover:bg-gray-100 flex items-center justify-center transition-colors"
            >
              <X className="h-4 w-4 text-gray-400" />
            </button>
          </div>

          {/* New Chat */}
          <div className="px-3 pt-3">
            <button
              onClick={() => { startNewChat(); setSidebarOpen(false); }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-orange-50 hover:bg-orange-100 transition-colors text-gray-700 font-medium text-sm border border-orange-200/50"
            >
              <Plus className="h-4 w-4 text-orange-500" />
              New Chat
            </button>
          </div>

          {/* Nav links */}
          <nav className="flex-1 px-3 mt-3 space-y-0.5 overflow-y-auto">
            <button className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-gray-100 transition-colors text-gray-600 text-sm">
              <Clock className="h-4 w-4" />
              Chat History
            </button>
            <button className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-gray-100 transition-colors text-gray-600 text-sm">
              <ArrowLeftRight className="h-4 w-4" />
              Transactions
            </button>
            <button className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-gray-100 transition-colors text-gray-600 text-sm">
              <Gift className="h-4 w-4" />
              Earn Credits
            </button>
            <button className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-gray-100 transition-colors text-gray-600 text-sm">
              <Settings className="h-4 w-4" />
              Settings
            </button>
          </nav>

          {/* Premium card */}
          <div className="mx-3 mb-3 p-3 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white">
            <div className="flex items-center gap-2 mb-2">
              <Crown className="h-4 w-4" />
              <span className="font-semibold text-sm">Go Premium</span>
            </div>
            <p className="text-white/80 text-xs leading-relaxed mb-3">
              Unlimited credits, priority responses & exclusive features.
            </p>
            <button className="w-full py-2 bg-white text-orange-600 rounded-lg text-sm font-semibold hover:bg-white/90 transition-colors">
              Upgrade
            </button>
          </div>

          {/* Credits at bottom */}
          <div className="px-4 py-3 border-t border-gray-100">
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-500">Daily Credits</span>
              <div className="flex items-center gap-1">
                <Zap className="h-3 w-3 text-orange-500" />
                <span className="text-sm font-semibold text-gray-800">{credits}/{DAILY_CREDITS}</span>
              </div>
            </div>
            <div className="mt-1.5 h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-orange-500 rounded-full transition-all"
                style={{ width: `${(credits / DAILY_CREDITS) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Main ── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <div className="flex items-center justify-between px-4 md:px-6 py-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => sidebarOpen ? setSidebarOpen(false) : setSidebarOpen(true)}
              className="h-9 w-9 rounded-full hover:bg-orange-100 flex items-center justify-center transition-colors md:hidden"
            >
              <Menu className="h-5 w-5 text-gray-600" />
            </button>
            <button
              onClick={() => navigate(-1)}
              className="h-9 w-9 rounded-full hover:bg-orange-100 flex items-center justify-center transition-colors"
            >
              <ArrowLeft className="h-5 w-5 text-gray-600" />
            </button>
            <span className="font-semibold text-gray-800 text-lg tracking-tight">Lumio AI</span>
          </div>

          <div className="flex items-center gap-2.5">
            {hasConversation && (
              <button
                onClick={startNewChat}
                className="md:hidden h-8 w-8 rounded-full hover:bg-orange-100 flex items-center justify-center transition-colors"
                title="New chat"
              >
                <Pencil className="h-4 w-4 text-gray-500" />
              </button>
            )}
            <span className="bg-orange-100 text-orange-600 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider">
              beta
            </span>
            <div className="flex items-center gap-1.5 bg-white rounded-full px-3 py-1.5 shadow-sm border border-orange-200/50">
              <Zap className="h-3.5 w-3.5 text-orange-500" />
              <span className="text-gray-800 text-sm font-semibold">{credits}</span>
              <span className="text-gray-400 text-xs">/{DAILY_CREDITS}</span>
            </div>
          </div>
        </div>

        {hasConversation ? (
          /* ═══════ CHAT VIEW ═══════ */
          <>
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-3xl mx-auto px-4 md:px-6 py-6 space-y-6">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex gap-3 items-start",
                      msg.role === "user" && "flex-row-reverse"
                    )}
                  >
                    <div
                      className={cn(
                        "h-8 w-8 rounded-full flex items-center justify-center shrink-0 mt-0.5",
                        msg.role === "assistant" ? "bg-orange-100" : "bg-orange-500"
                      )}
                    >
                      {msg.role === "assistant" ? (
                        <Sparkles className="h-4 w-4 text-orange-500" />
                      ) : (
                        <User className="h-4 w-4 text-white" />
                      )}
                    </div>
                    <div
                      className={cn(
                        "rounded-2xl px-4 py-3 text-sm leading-relaxed max-w-[80%]",
                        msg.role === "user"
                          ? "bg-orange-500 text-white rounded-tr-sm"
                          : "bg-white text-gray-700 border border-gray-100 shadow-sm rounded-tl-sm"
                      )}
                    >
                      {msg.role === "assistant" ? (
                        <SimpleMarkdown content={msg.content} />
                      ) : (
                        msg.content
                      )}
                    </div>
                  </div>
                ))}

                {/* Typing indicator */}
                {isLoading && (
                  <div className="flex gap-3 items-start">
                    <div className="h-8 w-8 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
                      <Sparkles className="h-4 w-4 text-orange-500 animate-pulse" />
                    </div>
                    <div className="bg-white border border-gray-100 shadow-sm rounded-2xl rounded-tl-sm px-4 py-3">
                      <div className="flex gap-1.5 items-center">
                        {[0, 150, 300].map((d) => (
                          <span
                            key={d}
                            className="h-2 w-2 bg-orange-300 rounded-full animate-bounce"
                            style={{ animationDelay: `${d}ms` }}
                          />
                        ))}
                        <span className="text-xs text-gray-400 ml-2">Thinking...</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* No credits */}
                {credits === 0 && !isLoading && (
                  <div className="mx-auto text-center p-4 bg-white rounded-2xl border border-orange-200/60 shadow-sm max-w-md">
                    <Zap className="h-5 w-5 text-orange-400 mx-auto mb-2" />
                    <p className="text-gray-800 font-semibold text-sm">No credits remaining</p>
                    <p className="text-gray-400 text-xs mt-1">
                      Daily credits reset at midnight. Top up for unlimited access.
                    </p>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Bottom input */}
            <div className="bg-orange-50/80 backdrop-blur-sm">
              <div className="max-w-3xl mx-auto px-4 md:px-6 py-3">
                {renderInputBar(false)}
                <p className="text-gray-400 text-[10px] mt-2 text-center">
                  Lumio AI may make mistakes — always verify important actions on-chain.
                </p>
              </div>
            </div>
          </>
        ) : (
          /* ═══════ LANDING VIEW (Gemini-style) ═══════ */
          <div className="flex-1 flex flex-col items-center justify-center px-4 pb-10">
            {/* Greeting */}
            <div className="flex items-center gap-2.5 mb-2">
              <Sparkles className="h-7 w-7 text-orange-400" />
              <span className="text-xl text-orange-400 font-medium">Hi {displayName}</span>
            </div>
            <h1 className="text-4xl md:text-[42px] font-semibold text-gray-800 mb-10 text-center leading-tight">
              Where should we start?
            </h1>

            {/* Input bar */}
            <div className="w-full max-w-2xl mb-8">{renderInputBar(true)}</div>

            {/* Quick action chips */}
            <div className="flex flex-wrap justify-center gap-2.5 max-w-2xl">
              {QUICK_ACTIONS.map((action) => (
                <button
                  key={action.label}
                  onClick={() => sendMessage(action.prompt)}
                  disabled={isLoading || credits <= 0}
                  className="bg-white border border-orange-200/60 rounded-full px-4 py-2.5 text-sm text-gray-600 hover:bg-orange-50 hover:border-orange-300 hover:text-gray-800 transition-all flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="text-base">{action.emoji}</span>
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
