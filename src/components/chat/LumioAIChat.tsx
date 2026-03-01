import { useState, useRef, useEffect, useCallback } from "react";
import { X, Send, Bot, User, Loader2, MessageCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/logo.png";

interface Message {
  id: string;
  role: "assistant" | "user";
  content: string;
}

const WELCOME_MESSAGE: Message = {
  id: "welcome",
  role: "assistant",
  content: "Hey! 👋 I'm Lumio AI — your guide to everything on Lumio Marketplace. Ask me about NFTs, the Launchpad, staking, or anything else!",
};

export function LumioAIChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      // Build conversation history (exclude welcome, last 10 messages)
      const history = [...messages.filter((m) => m.id !== "welcome"), userMsg]
        .slice(-10)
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

  // Format message content with basic markdown-like rendering
  const formatContent = (content: string) => {
    // Bold
    let formatted = content.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    // Bullet points
    formatted = formatted.replace(/^- (.+)$/gm, '• $1');
    // Numbered lists
    formatted = formatted.replace(/^(\d+)\. (.+)$/gm, '<span class="font-semibold">$1.</span> $2');
    return formatted;
  };

  return (
    <>
      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-20 right-4 sm:right-6 z-[9998] w-[calc(100vw-2rem)] sm:w-[400px] max-h-[70vh] flex flex-col rounded-2xl border border-border bg-background shadow-2xl shadow-lumio-primary/10 overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-300">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-lumio-primary to-lumio-secondary">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-background/20 flex items-center justify-center">
                <img src={logo} alt="Lumio" className="h-5 w-5 object-contain" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-background">Lumio AI</h3>
                <p className="text-[10px] text-background/70">Your marketplace guide</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsOpen(false)}
              className="h-8 w-8 p-0 text-background hover:bg-background/20 hover:text-background rounded-full"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-[200px] max-h-[50vh] scrollbar-thin">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-2 items-start",
                  msg.role === "user" ? "flex-row-reverse" : ""
                )}
              >
                {/* Avatar */}
                <div
                  className={cn(
                    "h-7 w-7 rounded-full flex items-center justify-center shrink-0 mt-0.5",
                    msg.role === "assistant"
                      ? "bg-lumio-primary/20"
                      : "bg-foreground/10"
                  )}
                >
                  {msg.role === "assistant" ? (
                    <Sparkles className="h-3.5 w-3.5 text-lumio-primary" />
                  ) : (
                    <User className="h-3.5 w-3.5 text-foreground/70" />
                  )}
                </div>

                {/* Bubble */}
                <div
                  className={cn(
                    "rounded-2xl px-3 py-2 text-sm max-w-[80%] leading-relaxed",
                    msg.role === "user"
                      ? "bg-lumio-primary text-background rounded-tr-sm"
                      : "bg-muted text-foreground rounded-tl-sm"
                  )}
                  dangerouslySetInnerHTML={{ __html: formatContent(msg.content) }}
                />
              </div>
            ))}

            {/* Typing indicator */}
            {isLoading && (
              <div className="flex gap-2 items-start">
                <div className="h-7 w-7 rounded-full bg-lumio-primary/20 flex items-center justify-center shrink-0">
                  <Sparkles className="h-3.5 w-3.5 text-lumio-primary" />
                </div>
                <div className="bg-muted rounded-2xl rounded-tl-sm px-4 py-3">
                  <div className="flex gap-1">
                    <span className="h-2 w-2 bg-foreground/40 rounded-full animate-bounce [animation-delay:0ms]" />
                    <span className="h-2 w-2 bg-foreground/40 rounded-full animate-bounce [animation-delay:150ms]" />
                    <span className="h-2 w-2 bg-foreground/40 rounded-full animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="border-t border-border px-3 py-3">
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything..."
                disabled={isLoading}
                className="flex-1 bg-muted border-none rounded-full px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-lumio-primary/50 disabled:opacity-50"
              />
              <Button
                size="sm"
                onClick={sendMessage}
                disabled={!input.trim() || isLoading}
                className="h-9 w-9 rounded-full p-0 bg-lumio-primary hover:bg-lumio-primary/90 text-background shrink-0"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "fixed bottom-6 right-4 sm:right-6 z-[9997] h-12 w-12 rounded-full flex items-center justify-center shadow-lg transition-all duration-300",
          isOpen
            ? "bg-foreground text-background scale-90"
            : "bg-gradient-to-br from-lumio-primary to-lumio-secondary text-background hover:scale-110 hover:shadow-lumio-primary/40 hover:shadow-xl"
        )}
      >
        {isOpen ? (
          <X className="h-5 w-5" />
        ) : (
          <Bot className="h-6 w-6" />
        )}
      </button>
    </>
  );
}
