import { useState, useRef, useEffect, useCallback } from "react";
import {
  Send, User, Zap, Plus,
  ArrowLeft, Bot, Headphones, MessageCircle, Lock,
  Menu, Settings, ChevronDown, Pencil, X,
  Clock, Crown, Gift, Code2, Copy, Check,
  Users, Share2, Coins, Moon, Sun, ChevronRight,
  Shield, Key, ExternalLink, Loader2, AlertCircle, BookOpen
} from "lucide-react";
import lumioLogo from "@/assets/lumio-ai-logo.svg";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useWallet } from "@/hooks/useWallet";
import { WalletSwitcher } from "@/components/ui/wallet-switcher";
import { usePublicClient } from "wagmi";
import { parseEther } from "viem";
import { useAIActions, parseActionsFromReply, stripActionBlocks } from "@/hooks/useAIActions";
import type { AIAction, AIActionResult } from "@/hooks/useAIActions";
import { AIActionGroup } from "@/components/ai/AIActionCard";
import { AIArtGallery } from "@/components/ai/AIArtGallery";
import type { GeneratedImage } from "@/components/ai/AIArtGallery";
import { AIMetadataBuilder } from "@/components/ai/AIMetadataBuilder";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useOpenMarketplace } from "@/hooks/useOpenMarketplace";
import { useLaunchpadFactory, type TokenConfig } from "@/hooks/useLaunchpadFactory";
import { useNFTCollectionFactory, type CreateCollectionParams } from "@/hooks/useNFTCollectionFactory";
import { useDegenSwapWrite } from "@/hooks/useDegenSwap";
import { useWriteContract } from "wagmi";

/* ═══════════ Credits ═══════════ */

const DAILY_CREDITS = 5;
const AGENT_MIN_COST = 2; // minimum credits required to send one agent message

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
    // Clamp stored credits to max DAILY_CREDITS (handles old cached values)
    const credits = typeof data.credits === "number" ? Math.min(data.credits, DAILY_CREDITS) : DAILY_CREDITS;
    if (credits !== data.credits) {
      localStorage.setItem(key, JSON.stringify({ credits, date: today }));
    }
    return credits;
  } catch {
    return DAILY_CREDITS;
  }
}

function deductCredit(walletAddress: string, cost: number): number {
  const key = `lumio_ai_credits_${walletAddress}`;
  const current = getCredits(walletAddress);
  const next = Math.max(0, current - cost);
  localStorage.setItem(key, JSON.stringify({ credits: next, date: new Date().toDateString() }));
  return next;
}

function calcAgentCost(message: string): number {
  const n = message.trim().length;
  const a = /\b(deploy|create collection|set base|transfer|list |sell |buy |mint |make offer|place bid|presale|launchpad)\b/i.test(message) ? 1 : 0;
  return Math.min(5, Math.max(AGENT_MIN_COST, (n > 300 ? 3 : 2) + a + (n > 700 ? 1 : 0)));
}

/* ═══════════ Device Fingerprint (sybil detection) ═══════════ */

function getDeviceFingerprint(): string {
  try {
    const parts = [
      navigator.userAgent,
      navigator.language,
      screen.width + "x" + screen.height,
      screen.colorDepth,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      navigator.hardwareConcurrency || 0,
      (navigator as unknown as Record<string, unknown>).deviceMemory || 0,
    ];
    let hash = 0;
    const str = parts.join("|");
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
    }
    return "fp_" + Math.abs(hash).toString(36);
  } catch {
    return "fp_unknown";
  }
}

/* ═══════════ NFT Gate Config (from Admin Panel → app_settings) ═══════════ */

interface GateConfig {
  collection_address: string;
  collection_name: string;
  gate_enabled: boolean;
  gate_chat: boolean;
  gate_api: boolean;
}

const DEFAULT_GATE: GateConfig = {
  collection_address: '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de',
  collection_name: 'Lumio Genesis',
  gate_enabled: true,
  gate_chat: true,
  gate_api: true,
};

async function fetchGateConfig(): Promise<GateConfig> {
  try {
    const { data } = await (supabase as any)
      .from('app_settings')
      .select('value')
      .eq('key', 'ai_gate_collection')
      .maybeSingle();
    if (data?.value) return JSON.parse(data.value) as GateConfig;
  } catch (e) {
    console.error('Failed to fetch gate config:', e);
  }
  return DEFAULT_GATE;
}

/* ═══════════ NFT-Gated API Key ═══════════ */

const ERC721_BALANCE_ABI = [{
  inputs: [{ name: "owner", type: "address" }],
  name: "balanceOf",
  outputs: [{ name: "", type: "uint256" }],
  stateMutability: "view",
  type: "function",
}] as const;

function generateApiKey(wallet: string): string {
  // Deterministic key from wallet address
  let hash = 0;
  const seed = wallet.toLowerCase() + "lumio_api_v1";
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, "0");
  return `lm_sk_${wallet.slice(2, 10).toLowerCase()}${hex}${wallet.slice(-8).toLowerCase()}`;
}

function getStoredApiKey(wallet: string): string | null {
  return localStorage.getItem(`lumio_api_key_${wallet.toLowerCase()}`);
}

function storeApiKey(wallet: string, key: string): void {
  localStorage.setItem(`lumio_api_key_${wallet.toLowerCase()}`, key);
}

/* ═══════════ LUMI Rewards (Supabase-backed + localStorage cache) ═══════════ */

interface AIUserStats {
  lumi_balance: number;
  total_prompts: number;
  referral_count: number;
  referral_lumi: number;
  is_blacklisted: boolean;
}

const DEFAULT_STATS: AIUserStats = { lumi_balance: 0, total_prompts: 0, referral_count: 0, referral_lumi: 0, is_blacklisted: false };

const AGENT_LUMI_THRESHOLD = 100; // LUMI tokens required to unlock Agent mode

function getCachedStats(wallet: string): AIUserStats {
  try {
    const raw = localStorage.getItem(`lumio_ai_stats_${wallet}`);
    return raw ? { ...DEFAULT_STATS, ...JSON.parse(raw) } : DEFAULT_STATS;
  } catch { return DEFAULT_STATS; }
}

function setCachedStats(wallet: string, stats: AIUserStats) {
  localStorage.setItem(`lumio_ai_stats_${wallet}`, JSON.stringify(stats));
}

async function syncStatsToSupabase(wallet: string, stats: AIUserStats, fingerprint: string): Promise<void> {
  try {
    const { error } = await (supabase as any).from("ai_user_stats").upsert({
      wallet_address: wallet.toLowerCase(),
      lumi_balance: stats.lumi_balance,
      total_prompts: stats.total_prompts,
      referral_count: stats.referral_count,
      referral_lumi: stats.referral_lumi,
      is_blacklisted: stats.is_blacklisted,
      device_fingerprint: fingerprint,
      last_active: new Date().toISOString(),
    }, { onConflict: "wallet_address" }).select();
    if (error) console.error("[AI Stats] sync error:", error.message, error.details);
  } catch (e) { console.warn("[AI Stats] sync failed:", e); }
}

/* ═══════════ Debounced DB Sync (avoid hitting Supabase on every message) ═══════════ */
const SYNC_INTERVAL_MS = 30_000; // sync at most every 30 seconds
let _pendingSync: { wallet: string; stats: AIUserStats; fp: string } | null = null;
let _syncTimer: ReturnType<typeof setTimeout> | null = null;
let _lastSyncTime = 0;

function scheduleDebouncedSync(wallet: string, stats: AIUserStats, fp: string) {
  // Always update the pending payload (latest stats win)
  _pendingSync = { wallet, stats, fp };
  // Cache locally immediately (fast)
  setCachedStats(wallet, stats);

  const now = Date.now();
  const elapsed = now - _lastSyncTime;

  // If enough time has passed, sync immediately
  if (elapsed >= SYNC_INTERVAL_MS) {
    flushPendingSync();
    return;
  }

  // Otherwise schedule a deferred sync if not already queued
  if (!_syncTimer) {
    _syncTimer = setTimeout(() => {
      flushPendingSync();
    }, SYNC_INTERVAL_MS - elapsed);
  }
}

function flushPendingSync() {
  if (_syncTimer) { clearTimeout(_syncTimer); _syncTimer = null; }
  if (!_pendingSync) return;
  const { wallet, stats, fp } = _pendingSync;
  _pendingSync = null;
  _lastSyncTime = Date.now();
  syncStatsToSupabase(wallet, stats, fp);
}

// Flush on page unload so we don't lose the last batch of stats
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => flushPendingSync());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushPendingSync();
  });
}

async function fetchStatsFromSupabase(wallet: string): Promise<AIUserStats | null> {
  try {
    const { data, error } = await (supabase as any)
      .from("ai_user_stats")
      .select("lumi_balance, total_prompts, referral_count, referral_lumi, is_blacklisted")
      .eq("wallet_address", wallet.toLowerCase())
      .maybeSingle();
    if (error) console.error("[AI Stats] fetch error:", error.message, error.details);
    return data ? { ...DEFAULT_STATS, ...data } : null;
  } catch (e) { console.warn("[AI Stats] fetch failed:", e); return null; }
}

function calculateLumiReward(content: string): number {
  const len = content.length;
  if (len < 50) return 0;
  if (len < 200) return Math.round((Math.random() * 0.05 + 0.01) * 100) / 100;
  if (len < 500) return Math.round((Math.random() * 0.2 + 0.05) * 100) / 100;
  return Math.round((Math.random() * 0.8 + 0.2) * 100) / 100;
}

/* ═══════════ Referrals (sybil-safe) ═══════════ */

function getReferralCode(walletAddress: string): string {
  return walletAddress.slice(2, 10).toLowerCase();
}

async function checkAndRecordReferral(wallet: string, fingerprint: string): Promise<void> {
  try {
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get("ref");
    if (!refCode || refCode === getReferralCode(wallet)) return;

    const claimedKey = `lumio_ref_claimed_${wallet}`;
    if (localStorage.getItem(claimedKey)) return;

    // Sybil check: has this device already claimed a referral under another wallet?
    const fpClaimedKey = `lumio_ref_fp_${fingerprint}`;
    const previousWallet = localStorage.getItem(fpClaimedKey);
    if (previousWallet && previousWallet.toLowerCase() !== wallet.toLowerCase()) {
      // Same device, different wallet — flag as sybil
      console.warn("[Sybil] Duplicate device referral detected", { wallet, previousWallet, fingerprint });
      await (supabase as any).from("ai_sybil_flags").insert({
        flagged_wallet: wallet.toLowerCase(),
        related_wallet: previousWallet.toLowerCase(),
        device_fingerprint: fingerprint,
        reason: "same_device_multiple_referrals",
        flagged_at: new Date().toISOString(),
      }).then(() => {});
      return; // Block the referral
    }

    // Record referral
    localStorage.setItem(claimedKey, refCode);
    localStorage.setItem(fpClaimedKey, wallet.toLowerCase());

    // Credit the referrer via Supabase
    const { data: referrer } = await (supabase as any)
      .from("ai_user_stats")
      .select("wallet_address, lumi_balance, referral_count, referral_lumi")
      .ilike("wallet_address", `%${refCode}%`)
      .maybeSingle();

    if (referrer) {
      await (supabase as any).from("ai_user_stats").update({
        lumi_balance: (referrer.lumi_balance || 0) + 1,
        referral_count: (referrer.referral_count || 0) + 1,
        referral_lumi: (referrer.referral_lumi || 0) + 1,
      }).eq("wallet_address", referrer.wallet_address);
    }
  } catch { /* silent */ }
}

/* ═══════════ Chat History (localStorage) ═══════════ */

interface SavedChat {
  id: string;
  title: string;
  messages: ChatMessage[];
  mode: Mode;
  createdAt: number;
  updatedAt: number;
}

function getChatHistory(walletAddress: string): SavedChat[] {
  try {
    const raw = localStorage.getItem(`lumio_ai_history_${walletAddress}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveChatHistory(walletAddress: string, chats: SavedChat[]) {
  localStorage.setItem(`lumio_ai_history_${walletAddress}`, JSON.stringify(chats.slice(0, 50)));
}

function generateChatTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  if (!firstUser) return "New Chat";
  const text = firstUser.content.slice(0, 60);
  return text.length < firstUser.content.length ? text + "..." : text;
}

/* ═══════════ Types ═══════════ */

type Mode = "support" | "agent";
type SidebarView = "main" | "history" | "earn" | "settings" | "developer";

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
  actions?: AIAction[];
  images?: GeneratedImage[];
  metadata?: Record<string, unknown>[];
}

const MODE_CONFIG: Record<Mode, { label: string; icon: React.ElementType; description: string; available: boolean }> = {
  support:  { label: "Support",         icon: Headphones, description: "Guides, troubleshooting & diagnostics",   available: true },
  agent:    { label: "Market Agent",    icon: Bot,        description: "Trade, buy, list, create & execute",  available: true },
};

const QUICK_ACTIONS_BY_MODE: Record<Mode, { label: string; prompt: string }[]> = {
  support: [
    { label: "How to list NFT", prompt: "How do I list my NFT for sale on Lumio?" },
    { label: "Minting guide", prompt: "Walk me through creating and minting an NFT" },
    { label: "Metadata not loading", prompt: "My collection metadata isn't showing up on Lumio. The images are broken and traits aren't displaying." },
    { label: "Listing failed", prompt: "I tried to list my NFT but the transaction keeps failing. What could be wrong?" },
    { label: "Presale setup", prompt: "How do I create a token presale on Lumio Launch?" },
    { label: "Staking explained", prompt: "How does NFT staking and Lumio Points work?" },
  ],
  agent: [
    { label: "Buy an NFT", prompt: "I want to buy an NFT. Show me what's available on the marketplace" },
    { label: "List my NFT", prompt: "Show me my NFTs and help me list one for sale" },
    { label: "My Portfolio", prompt: "What NFTs do I own? Show me my full portfolio" },
    { label: "Floor Prices", prompt: "Show me the cheapest NFTs available right now across all collections" },
    { label: "Deploy Token", prompt: "I want to create and deploy a new ERC-20 token on Gravity Chain" },
    { label: "Launch Token", prompt: "Help me launch a token with a presale on Lumio Launchpad" },
  ],
};

/* ═══════════ Simple Markdown ═══════════ */

function SimpleMarkdown({ content, className }: { content: string; className?: string }) {
  const html = content
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="underline text-orange-600 hover:text-orange-700">$1</a>')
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

/* ═══════════ Component ═══════════ */

export default function LumioAI() {
  const { isConnected, user } = useWallet();
  const navigate = useNavigate();
  const publicClient = usePublicClient();

  const [mode, setMode] = useState<Mode>("support");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [credits, setCredits] = useState(DAILY_CREDITS);
  const [showModeMenu, setShowModeMenu] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarView, setSidebarView] = useState<SidebarView>("main");
  const [chatHistory, setChatHistory] = useState<SavedChat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [copiedApi, setCopiedApi] = useState(false);
  const [userStats, setUserStats] = useState<AIUserStats>(DEFAULT_STATS);
  const [copiedReferral, setCopiedReferral] = useState(false);
  const [lastReward, setLastReward] = useState<number | null>(null);
  const [isBlacklisted, setIsBlacklisted] = useState(false);
  const fingerprint = useRef(getDeviceFingerprint());

  // Art generation folder state (agent mode)
  const [metadataFolder, setMetadataFolder] = useState<Record<string, unknown>[]>([]);
  const [imageFolder, setImageFolder] = useState<GeneratedImage[]>([]);

  // NFT-gated API key state
  const [nftCheckLoading, setNftCheckLoading] = useState(false);
  const [hasGenesisNft, setHasGenesisNft] = useState(false);
  const [nftChecked, setNftChecked] = useState(false);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [showApiDocs, setShowApiDocs] = useState(false);
  const [showPremiumDialog, setShowPremiumDialog] = useState(false);

  // Admin-controlled gate config (from app_settings)
  const [gateConfig, setGateConfig] = useState<GateConfig>(DEFAULT_GATE);
  const [gateLoaded, setGateLoaded] = useState(false);
  const [chatGated, setChatGated] = useState(false); // true when user needs NFT for chat but doesn't hold one

  // AI Action System — marketplace hooks + action state
  const aiActions = useAIActions();
  const marketplace = useMarketplace();
  const openMarket = useOpenMarketplace();
  const launchpad = useLaunchpadFactory();
  const factory = useNFTCollectionFactory();
  const degenSwap = useDegenSwapWrite();
  const { writeContract: writeContractRaw } = useWriteContract();

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const modeMenuRef = useRef<HTMLDivElement>(null);

  const hasConversation = messages.length > 0;
  const displayName = user?.display_name || user?.wallet_address?.slice(0, 6) || "there";
  const walletAddr = user?.wallet_address || "";


  /* ── Effects ── */
  useEffect(() => {
    if (!walletAddr) return;
    setCredits(getCredits(walletAddr));
    setChatHistory(getChatHistory(walletAddr));

    // Load stats: try Supabase first, fall back to localStorage cache
    const loadStats = async () => {
      const remote = await fetchStatsFromSupabase(walletAddr);
      if (remote) {
        setUserStats(remote);
        setCachedStats(walletAddr, remote);
        if (remote.is_blacklisted) setIsBlacklisted(true);
      } else {
        const cached = getCachedStats(walletAddr);
        setUserStats(cached);
        // First visit — create record
        syncStatsToSupabase(walletAddr, cached, fingerprint.current);
      }
    };
    loadStats();
    checkAndRecordReferral(walletAddr, fingerprint.current);
  }, [walletAddr]);

  // NFT gate check — restore stored key if already generated
  useEffect(() => {
    if (!walletAddr) return;
    const stored = getStoredApiKey(walletAddr);
    if (stored) {
      setApiKey(stored);
      setHasGenesisNft(true);
      setNftChecked(true);
    }
  }, [walletAddr]);

  // Load admin-configured gate settings on mount
  useEffect(() => {
    const loadGate = async () => {
      const config = await fetchGateConfig();
      setGateConfig(config);
      setGateLoaded(true);
    };
    loadGate();
  }, []);

  // Auto-check NFT ownership when gate is loaded + wallet is connected + gate requires chat access
  useEffect(() => {
    if (!gateLoaded || !walletAddr || !publicClient) return;
    if (!gateConfig.gate_enabled || !gateConfig.collection_address) {
      setChatGated(false);
      return;
    }
    if (gateConfig.gate_chat) {
      // Auto-check NFT for chat gating
      const checkChat = async () => {
        try {
          const balance = await publicClient.readContract({
            address: gateConfig.collection_address as `0x${string}`,
            abi: ERC721_BALANCE_ABI,
            functionName: "balanceOf",
            args: [walletAddr as `0x${string}`],
          } as any);
          const holds = BigInt(balance as any) > 0n;
          setChatGated(!holds); // gated = doesn't hold the NFT
          if (holds) setHasGenesisNft(true);
        } catch (e) {
          console.error("Chat gate NFT check failed:", e);
          setChatGated(false); // on error, don't gate (fail open)
        }
      };
      checkChat();
    }
  }, [gateLoaded, walletAddr, publicClient, gateConfig]);

  const checkNftEligibility = async () => {
    if (!walletAddr || !publicClient || !gateConfig.collection_address) return;
    setNftCheckLoading(true);
    try {
      const balance = await publicClient.readContract({
        address: gateConfig.collection_address as `0x${string}`,
        abi: ERC721_BALANCE_ABI,
        functionName: "balanceOf",
        args: [walletAddr as `0x${string}`],
      } as any);
      const holds = BigInt(balance as any) > 0n;
      setHasGenesisNft(holds);
      setNftChecked(true);
      if (holds) {
        const stored = getStoredApiKey(walletAddr);
        if (stored) setApiKey(stored);
      }
    } catch (e) {
      console.error("NFT check failed:", e);
      setNftChecked(true);
      setHasGenesisNft(false);
    } finally {
      setNftCheckLoading(false);
    }
  };

  const handleGenerateApiKey = () => {
    if (!walletAddr) return;
    // If gate is enabled + API-gated, require NFT. Otherwise allow freely.
    if (gateConfig.gate_enabled && gateConfig.gate_api && !hasGenesisNft) return;
    const key = generateApiKey(walletAddr);
    storeApiKey(walletAddr, key);
    setApiKey(key);
  };

  // Auto-save chat when messages change
  useEffect(() => {
    if (!walletAddr || messages.length === 0) return;

    const title = generateChatTitle(messages);
    const now = Date.now();

    setChatHistory((prev) => {
      let updated: SavedChat[];
      if (activeChatId) {
        updated = prev.map((c) =>
          c.id === activeChatId ? { ...c, title, messages, mode, updatedAt: now } : c
        );
      } else {
        const newId = crypto.randomUUID();
        setActiveChatId(newId);
        updated = [{ id: newId, title, messages, mode, createdAt: now, updatedAt: now }, ...prev];
      }
      saveChatHistory(walletAddr, updated);
      return updated;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (modeMenuRef.current && !modeMenuRef.current.contains(e.target as Node)) setShowModeMenu(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  /* ── Wallet gate ── */
  if (!isConnected) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-orange-500 px-4 text-center">
        <div className="h-20 w-20 rounded-2xl bg-white/20 flex items-center justify-center mx-auto mb-6">
          <img src={lumioLogo} className="h-10 w-10 animate-color-shimmer" alt="Lumio AI" />
        </div>
        <h1 className="text-3xl font-bold text-white mb-2">Market Agent</h1>
        <p className="text-white/80 text-lg mb-1">Your intelligent marketplace assistant</p>
        <p className="text-white/55 text-sm mb-8 max-w-sm">
          Connect your wallet to access Lumio AI. You&apos;ll receive{" "}
          <strong className="text-white">5 free credits daily</strong> during the beta.
        </p>
        <WalletSwitcher variant="outline" size="lg" />
        <button onClick={() => navigate(-1)} className="text-white/50 text-sm hover:text-white transition-colors">
          Go back
        </button>
      </div>
    );
  }

  /* ── Handlers ── */
  const sendMessage = async (content?: string) => {
    const trimmed = (content || input).trim();
    // Support mode is free; agent mode requires credits
    if (!trimmed || isLoading || isBlacklisted || chatGated) return;

    const userMsg: ChatMessage = { id: crypto.randomUUID(), role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    // Only deduct credits in agent mode — support is free
    let agentCost = 0;
    if (mode === "agent") {
      agentCost = calcAgentCost(trimmed);
      const newCredits = deductCredit(walletAddr, agentCost);
      setCredits(newCredits);
    }

    try {
      const history = [...messages, userMsg].slice(-12).map((m) => ({ role: m.role, content: m.content }));
      const { data, error } = await supabase.functions.invoke("lumio-ai-chat", { body: { messages: history, mode, wallet_address: walletAddr } });
      if (error) throw error;

      const rawReply = data.reply || "Hmm, I couldn't process that. Try again?";

      // Parse executable actions from the AI response (agent mode only)
      let actions: AIAction[] = [];
      let cleanReply = rawReply;

      if (mode === "agent") {
        if (data.actions && Array.isArray(data.actions) && data.actions.length > 0) {
          actions = data.actions.map((a: Record<string, unknown>) => ({
            id: crypto.randomUUID(),
            type: a.type as AIAction['type'],
            label: (a.label as string) || String(a.type),
            description: (a.description as string) || '',
            params: (a.params as Record<string, unknown>) || {},
            requiresWallet: aiActions.ACTION_REGISTRY[a.type as AIAction['type']]?.requiresWallet ?? false,
            estimatedCost: a.estimatedCost as string | undefined,
            status: 'pending' as const,
          }));
        } else {
          actions = parseActionsFromReply(rawReply);
          cleanReply = stripActionBlocks(rawReply);
        }
      }

      // Parse generated SVG images (agent mode)
      let generatedImages: GeneratedImage[] | undefined;
      if (mode === "agent" && data.images && Array.isArray(data.images) && data.images.length > 0) {
        generatedImages = data.images.map((img: { id: number; svg: string }) => ({
          id: crypto.randomUUID(),
          name: `${img.id}.svg`,
          svg: img.svg,
        }));
      } else if (mode === "agent") {
        // Fallback: parse SVGs from reply text
        const svgRegex = /```svg\s*\n([\s\S]*?)```/g;
        const svgs: GeneratedImage[] = [];
        let svgMatch: RegExpExecArray | null;
        let idx = 0;
        while ((svgMatch = svgRegex.exec(cleanReply)) !== null) {
          const svg = svgMatch[1].trim();
          if (svg.startsWith('<svg')) {
            svgs.push({ id: crypto.randomUUID(), name: `${idx}.svg`, svg });
            idx++;
          }
        }
        if (svgs.length > 0) {
          generatedImages = svgs;
          cleanReply = cleanReply.replace(/```svg\s*\n[\s\S]*?```/g, '').trim();
        }
      }

      // Parse metadata blocks (agent mode)
      let metadataItems: Record<string, unknown>[] | undefined;
      if (mode === "agent" && data.metadata && Array.isArray(data.metadata)) {
        metadataItems = data.metadata;
      } else if (mode === "agent") {
        const metaRegex = /```metadata\s*\n([\s\S]*?)```/g;
        const metas: Record<string, unknown>[] = [];
        let metaMatch: RegExpExecArray | null;
        while ((metaMatch = metaRegex.exec(cleanReply)) !== null) {
          try { metas.push(JSON.parse(metaMatch[1].trim())); } catch { /* skip */ }
        }
        if (metas.length > 0) {
          metadataItems = metas;
          cleanReply = cleanReply.replace(/```metadata\s*\n[\s\S]*?```/g, '').trim();
        }
      }

      // Store metadata in session for download
      if (metadataItems && metadataItems.length > 0) {
        setMetadataFolder(prev => [...prev, ...metadataItems!]);
      }
      if (generatedImages && generatedImages.length > 0) {
        setImageFolder(prev => [...prev, ...generatedImages!]);
      }

      const assistantMsgId = crypto.randomUUID();
      const assistantMsg: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        content: cleanReply,
        actions: actions.length > 0 ? actions : undefined,
        images: generatedImages,
        metadata: metadataItems && metadataItems.length > 0 ? metadataItems : undefined,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      // Register actions in the action system
      if (actions.length > 0) {
        aiActions.addActions(actions);
      }

      // Auto-downgrade to support mode if credits are no longer sufficient for agent
      if (mode === "agent" && agentCost > 0) {
        const remaining = getCredits(walletAddr);
        if (remaining < AGENT_MIN_COST) {
          setMode("support");
          setMessages((prev) => [...prev, {
            id: crypto.randomUUID(),
            role: "assistant",
            content: "**Credits exhausted.** You've used your daily agent credits — switched to **Support mode** automatically. Support is free and unlimited. Your credits reset at midnight. Hold 100+ LUMI to earn more daily credits.",
          }]);
        }
      }

      // Award LUMI for meaningful responses
      const reward = calculateLumiReward(cleanReply);
      if (reward > 0 && walletAddr) {
        const updated: AIUserStats = {
          ...userStats,
          lumi_balance: Math.round((userStats.lumi_balance + reward) * 100) / 100,
          total_prompts: userStats.total_prompts + 1,
        };
        setUserStats(updated);
        scheduleDebouncedSync(walletAddr, updated, fingerprint.current);
        setLastReward(reward);
        setTimeout(() => setLastReward(null), 3000);
      } else if (walletAddr) {
        const updated = { ...userStats, total_prompts: userStats.total_prompts + 1 };
        setUserStats(updated);
        scheduleDebouncedSync(walletAddr, updated, fingerprint.current);
      }
    } catch (err: any) {
      // Surface backend error messages when available to aid debugging
      console.error("LumioAI sendMessage error:", err);
      const errorMsg = err?.message || err?.error?.message || "Something went wrong. Please try again.";
      setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "assistant", content: errorMsg }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const startNewChat = () => {
    setMessages([]);
    setActiveChatId(null);
    setInput("");
    setSidebarView("main");
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const loadChat = (chat: SavedChat) => {
    setMessages(chat.messages);
    // Respect LUMI gate when loading saved chats; map legacy "premium" to "support"
    const rawMode = chat.mode as string;
    const savedMode: Mode = rawMode === "premium" ? "support" : (rawMode === "agent" ? "agent" : "support");
    setMode(savedMode === "agent" && userStats.lumi_balance < AGENT_LUMI_THRESHOLD ? "support" : savedMode);
    setActiveChatId(chat.id);
    setSidebarView("main");
    setSidebarOpen(false);
  };

  const deleteChat = (chatId: string) => {
    const updated = chatHistory.filter((c) => c.id !== chatId);
    setChatHistory(updated);
    saveChatHistory(walletAddr, updated);
    if (activeChatId === chatId) startNewChat();
  };

  /* ── AI Action Execution ── */

  const handleActionExecute = useCallback(async (action: AIAction) => {
    const updateActionInMessages = (actionId: string, updates: Partial<AIAction>) => {
      setMessages(prev => prev.map(msg => {
        if (!msg.actions) return msg;
        return {
          ...msg,
          actions: msg.actions.map(a => a.id === actionId ? { ...a, ...updates } : a),
        };
      }));
      aiActions.updateAction(actionId, updates);
    };

    // Read-only actions
    if (!action.requiresWallet) {
      updateActionInMessages(action.id, { status: 'executing' });
      try {
        const result = await aiActions.executeReadAction(action);
        updateActionInMessages(action.id, {
          status: result.success ? 'success' : 'error',
          resultMessage: result.message,
          error: result.success ? undefined : result.message,
        });
        // If the action returned useful info, append as assistant message
        if (result.success && result.message && !result.navigateTo) {
          setMessages(prev => [...prev, {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: result.message,
          }]);
        }
      } catch (e) {
        updateActionInMessages(action.id, {
          status: 'error',
          error: e instanceof Error ? e.message : 'Failed to execute action',
        });
      }
      return;
    }

    // Write actions — requires wallet
    const prepared = aiActions.prepareWriteAction(action);
    if (!prepared) {
      updateActionInMessages(action.id, {
        status: 'error',
        error: 'Wallet not connected. Please connect your wallet first.',
      });
      return;
    }

    updateActionInMessages(action.id, { status: 'confirming' });

    try {
      const { hookName, hookParams } = prepared;
      let txHash: string | undefined;

      // Route to the correct marketplace hook
      // Note: marketplace hooks return void (they show toasts internally)
      switch (hookName) {
        // Lumio Factory Marketplace (V2)
        case 'marketplace.listNFT':
          await marketplace.listNFT(
            hookParams.collectionAddress as string,
            BigInt(hookParams.tokenId as string),
            parseEther(String(hookParams.price)),
          );
          break;
        case 'marketplace.delistNFT':
          await marketplace.delistNFT(
            hookParams.collectionAddress as string,
            BigInt(hookParams.tokenId as string),
          );
          break;
        case 'marketplace.buyNFT':
          await marketplace.buyNFT(
            hookParams.collectionAddress as string,
            BigInt(hookParams.tokenId as string),
            parseEther(String(hookParams.price)),
          );
          break;
        case 'marketplace.makeOffer':
          await marketplace.makeOffer(
            hookParams.collectionAddress as string,
            BigInt(hookParams.tokenId as string),
            parseEther(String(hookParams.price)),
            BigInt(Number(hookParams.duration || 7)),
          );
          break;
        case 'marketplace.acceptOffer':
          await marketplace.acceptOffer(
            hookParams.collectionAddress as string,
            BigInt(hookParams.tokenId as string),
            BigInt(hookParams.offerIndex as string),
          );
          break;
        case 'marketplace.cancelOffer':
          await marketplace.cancelOffer(
            hookParams.collectionAddress as string,
            BigInt(hookParams.tokenId as string),
            BigInt(hookParams.offerIndex as string),
          );
          break;
        case 'marketplace.makeCollectionOffer':
          await marketplace.makeCollectionOffer(
            hookParams.collectionAddress as string,
            BigInt(hookParams.quantity as string || '1'),
            parseEther(String(hookParams.price)),
            BigInt(Number(hookParams.duration || 7)),
          );
          break;
        case 'marketplace.createAuction':
          await marketplace.createAuction(
            hookParams.collectionAddress as string,
            BigInt(hookParams.tokenId as string),
            parseEther(String(hookParams.startingPrice)),
            BigInt(Number(hookParams.duration || 86400)),
          );
          break;
        case 'marketplace.placeBid':
          await marketplace.placeBid(
            hookParams.collectionAddress as string,
            BigInt(hookParams.tokenId as string),
            parseEther(String(hookParams.bidAmount)),
          );
          break;

        // Open Market (external NFTs)
        case 'openMarket.listItem':
          await openMarket.listItem(
            hookParams.collectionAddress as string,
            BigInt(hookParams.tokenId as string),
            parseEther(String(hookParams.price)),
          );
          break;
        case 'openMarket.buyItem':
          await openMarket.buyItem(
            BigInt(hookParams.listId as string),
            BigInt(1),
            parseEther(String(hookParams.price)),
          );
          break;
        case 'openMarket.makeOffer':
          await openMarket.makeOffer(
            BigInt(hookParams.listId as string),
            '0x0000000000000000000000000000000000000000',
            parseEther(String(hookParams.price)),
            BigInt(1),
            Number(hookParams.duration || 7),
          );
          break;

        // Launchpad
        case 'factory.createCollection': {
          const collectionParams: CreateCollectionParams = {
            name: hookParams.name as string,
            symbol: hookParams.symbol as string,
            baseURI: (hookParams.baseUri as string) || '',
            royaltyFee: Number(hookParams.royaltyFee || 500),
            royaltyRecipient: walletAddr,
            mintPrice: String(hookParams.mintPrice || '0'),
            maxSupply: Number(hookParams.maxSupply || 1000),
            transferable: true,
          };
          await factory.createCollection(collectionParams);
          txHash = factory.hash || undefined;
          break;
        }

        case 'collection.setBaseURI': {
          // Generic setBaseURI call — works for V2 and V3 collections
          const collAddr = hookParams.collectionAddress as string;
          const newUri = hookParams.baseUri as string;
          if (!collAddr || !newUri) throw new Error('Missing collection address or base URI');
          // Use the standard ERC721 setBaseURI ABI — shared across V2/V3
          writeContractRaw({
            address: collAddr as `0x${string}`,
            abi: [{ type: 'function', name: 'setBaseURI', inputs: [{ name: '_newBaseURI', type: 'string' }], outputs: [], stateMutability: 'nonpayable' }] as const,
            functionName: 'setBaseURI',
            args: [newUri],
          } as any);
          break;
        }

        case 'launchpad.createToken': {
          const features = (hookParams.features || {}) as Record<string, unknown>;
          const tokenConfig: TokenConfig = {
            name: hookParams.name as string,
            symbol: hookParams.symbol as string,
            decimals: 18,
            totalSupply: String(hookParams.initialSupply || hookParams.totalSupply || '1000000'),
            maxSupply: String(hookParams.maxSupply || hookParams.initialSupply || hookParams.totalSupply || '1000000'),
            mintable: Boolean(features.mintable),
            burnable: Boolean(features.burnable),
            pausable: Boolean(features.pausable),
            burnOnTransferBps: Number(features.burn_on_transfer_bps || features.burnOnTransferBps || 0),
            taxOnTransferBps: Number(features.tax_on_transfer_bps || features.taxOnTransferBps || 0),
            taxReceiver: (features.tax_receiver as string) || (features.taxReceiver as string) || '',
            hasReflections: Boolean(features.has_reflections || features.hasReflections),
            reflectionBps: Number(features.reflection_bps || features.reflectionBps || 0),
          };
          txHash = (await launchpad.deployToken(tokenConfig)) || undefined;
          break;
        }
        case 'launchpad.contribute':
          txHash = (await launchpad.contribute(
            Number(hookParams.projectId),
            hookParams.amount as string,
          )) || undefined;
          break;

        // DegenSwap
        case 'degenSwap.swap': {
          const direction = hookParams.direction as string || 'buy';
          if (direction === 'sell') {
            txHash = (await degenSwap.sellTokens(
              hookParams.tokenAddress as string,
              String(hookParams.amountIn),
              '0', // minGOut — slippage handled by contract
            )) || undefined;
          } else {
            txHash = (await degenSwap.buyTokens(
              hookParams.tokenAddress as string,
              String(hookParams.amountIn),
              '0', // minTokensOut — slippage handled by contract
            )) || undefined;
          }
          break;
        }
        case 'degenSwap.addLiquidity':
          txHash = (await degenSwap.addLiquidity(
            hookParams.tokenAddress as string,
            String(hookParams.amountToken),
            String(hookParams.amountG),
          )) || undefined;
          break;
        case 'degenSwap.removeLiquidity':
          txHash = (await degenSwap.removeLiquidity(
            hookParams.tokenAddress as string,
            String(hookParams.lpShares),
          )) || undefined;
          break;
        case 'degenSwap.createPool':
          txHash = (await degenSwap.createPool(
            hookParams.tokenAddress as string,
            String(hookParams.initialTokenAmount),
            String(hookParams.initialGAmount),
          )) || undefined;
          break;
        case 'degenSwap.placeLimitOrder': {
          const orderType = (hookParams.orderType as string) || 'buy';
          if (orderType === 'sell') {
            txHash = (await degenSwap.placeSellOrder(
              hookParams.tokenAddress as string,
              String(hookParams.amount),
              String(hookParams.targetPrice),
              '0',
            )) || undefined;
          } else {
            txHash = (await degenSwap.placeBuyOrder(
              hookParams.tokenAddress as string,
              String(hookParams.amount),
              String(hookParams.targetPrice),
              '0',
            )) || undefined;
          }
          break;
        }
        case 'degenSwap.cancelLimitOrder':
          txHash = (await degenSwap.cancelLimitOrder(
            Number(hookParams.orderId),
          )) || undefined;
          break;

        default:
          updateActionInMessages(action.id, {
            status: 'error',
            error: `Action "${hookName}" is not yet supported. Check back soon!`,
          });
          return;
      }

      updateActionInMessages(action.id, {
        status: 'executing',
      });

      // If we got a hash, the transaction was submitted
      if (txHash) {
        updateActionInMessages(action.id, {
          status: 'success',
          txHash,
          resultMessage: 'Transaction submitted successfully!',
        });
      } else {
        updateActionInMessages(action.id, {
          status: 'success',
          resultMessage: 'Action completed!',
        });
      }

      // Auto-continue the conversation after a successful transaction
      const explorerLink = txHash ? `https://explorer.gravity.xyz/tx/${txHash}` : '';
      const continuationMsg = explorerLink
        ? `My "${action.label}" transaction was submitted successfully. Tx: ${explorerLink} — What should I do next?`
        : `The "${action.label}" action completed. What should I do next?`;
      // Small delay so the user sees the success state before the follow-up
      setTimeout(() => sendMessage(continuationMsg), 1200);
    } catch (e) {
      const errorMsg = e instanceof Error ? e.message : 'Transaction failed or was rejected';
      // User rejections are not errors
      const isRejection = errorMsg.toLowerCase().includes('reject') || errorMsg.toLowerCase().includes('denied');
      updateActionInMessages(action.id, {
        status: isRejection ? 'cancelled' : 'error',
        error: isRejection ? 'Transaction cancelled by user' : errorMsg,
      });
    }
  }, [aiActions, marketplace, openMarket, degenSwap, sendMessage]);

  const handleActionCancel = useCallback((actionId: string) => {
    setMessages(prev => prev.map(msg => {
      if (!msg.actions) return msg;
      return {
        ...msg,
        actions: msg.actions.map(a => a.id === actionId ? { ...a, status: 'cancelled' as const } : a),
      };
    }));
    aiActions.updateAction(actionId, { status: 'cancelled' });
  }, [aiActions]);

  const copyApiKey = () => {
    if (!apiKey) return;
    navigator.clipboard.writeText(apiKey);
    setCopiedApi(true);
    setTimeout(() => setCopiedApi(false), 2000);
  };

  const copyReferralLink = () => {
    const link = `https://lumio.markets/lumio-ai?ref=${getReferralCode(walletAddr)}`;
    navigator.clipboard.writeText(link);
    setCopiedReferral(true);
    setTimeout(() => setCopiedReferral(false), 2000);
  };

  const openSidebar = (view: SidebarView) => {
    setSidebarView(view);
    setSidebarOpen(true);
  };

  /* ── Mode selector ── */
  const CurrentModeIcon = MODE_CONFIG[mode].icon;
  const canAccessAgent = userStats.lumi_balance >= AGENT_LUMI_THRESHOLD;
  const [showAgentGateDialog, setShowAgentGateDialog] = useState(false);

  const handleModeSwitch = (key: Mode) => {
    if (key === "agent" && !canAccessAgent) {
      setShowAgentGateDialog(true);
      setShowModeMenu(false);
      return;
    }
    setMode(key);
    setShowModeMenu(false);
  };

  const renderModeSelector = () => (
    <div ref={modeMenuRef} className="relative">
      <button
        onClick={() => setShowModeMenu(!showModeMenu)}
        className={cn(
          "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm transition-colors",
          mode === "agent" ? "bg-orange-100 hover:bg-orange-200 text-orange-600" :
          "bg-gray-100 hover:bg-gray-200 text-gray-600"
        )}
      >
        <CurrentModeIcon className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{MODE_CONFIG[mode].label}</span>
        <ChevronDown className={cn("h-3 w-3 transition-transform", showModeMenu && "rotate-180")} />
      </button>
      {showModeMenu && (
        <div className="absolute bottom-full left-0 mb-2 bg-white rounded-xl shadow-xl border border-gray-200 py-2 min-w-[260px] z-[100]">
          <p className="px-3 pb-1.5 text-[10px] uppercase tracking-wider text-gray-400 font-semibold">Switch Mode</p>
          {(Object.entries(MODE_CONFIG) as [Mode, (typeof MODE_CONFIG)[Mode]][]).map(([key, cfg]) => {
            const isLocked = key === "agent" && !canAccessAgent;
            return (
              <button
                key={key}
                disabled={!cfg.available}
                onClick={() => { if (cfg.available) handleModeSwitch(key); }}
                className={cn(
                  "w-full text-left px-3 py-2.5 flex items-center gap-3 text-sm transition-colors",
                  !cfg.available ? "opacity-50 cursor-not-allowed text-gray-400" :
                  "hover:bg-orange-50 text-gray-700",
                  mode === key && cfg.available && !isLocked && "bg-orange-50 text-orange-600"
                )}
              >
                <div className={cn(
                  "h-7 w-7 rounded-lg flex items-center justify-center shrink-0",
                  key === "agent" ? "bg-orange-100 text-orange-500" :
                  "bg-gray-100 text-gray-500"
                )}>
                  {isLocked ? <Lock className="h-3.5 w-3.5" /> : <cfg.icon className="h-3.5 w-3.5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-[13px]">{cfg.label}</div>
                  <div className="text-[11px] text-gray-400 leading-tight">
                    {isLocked
                      ? `Hold ${AGENT_LUMI_THRESHOLD} LUMI to unlock`
                      : cfg.description}
                  </div>
                </div>
                {mode === key && !isLocked && <Check className="h-3.5 w-3.5 text-orange-500 shrink-0" />}
                {isLocked && <span className="text-[10px] bg-orange-100 text-orange-600 rounded px-1.5 py-0.5 shrink-0 font-medium">{AGENT_LUMI_THRESHOLD} LUMI</span>}
                {!cfg.available && !isLocked && <span className="text-[10px] bg-gray-100 text-gray-500 rounded px-1.5 py-0.5 shrink-0">Soon</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  /* ── Input bar ── */
  const renderInputBar = (landing: boolean) => {
    if (isBlacklisted) {
      return (
        <div className={cn("flex items-center gap-3 rounded-3xl px-5 py-4 border", landing ? "bg-white border-red-200/60 shadow-sm" : "bg-white border-red-200 shadow-sm")}>
          <Shield className="h-4 w-4 text-red-400 shrink-0" />
          <span className="text-red-500 text-sm">Your account has been restricted. Contact team@lumio.markets for assistance.</span>
        </div>
      );
    }
    if (chatGated && gateConfig.gate_enabled && gateConfig.gate_chat) {
      return (
        <div className={cn("flex items-center gap-3 rounded-3xl px-5 py-4 border", landing ? "bg-white border-orange-200/60 shadow-sm" : "bg-white border-orange-200 shadow-sm")}>
          <Lock className="h-4 w-4 text-orange-400 shrink-0" />
          <div className="flex-1">
            <span className="text-orange-600 text-sm font-medium">NFT Required</span>
            <p className="text-orange-500/70 text-xs mt-0.5">
              Hold a <strong>{gateConfig.collection_name || "required collection"}</strong> NFT to access Market Agent chat.{" "}
              <a
                href={`https://lumio.markets/live/${gateConfig.collection_address}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-orange-600 hover:text-orange-700"
              >
                Get one here →
              </a>
            </p>
          </div>
        </div>
      );
    }
    return (
      <div className={cn("relative rounded-3xl border transition-all", landing ? "bg-white border-orange-200/60 shadow-sm focus-within:shadow-md focus-within:border-orange-300" : "bg-white border-gray-200 shadow-sm focus-within:shadow-md focus-within:border-orange-300")}>
        <div className={cn("px-5", landing ? "pt-5 pb-2" : "pt-4 pb-1.5")}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={mode === "agent" ? "Ask Market Agent to trade, create, or generate..." : "Ask anything about Lumio..."}
            disabled={isLoading}
            rows={1}
            className={cn("w-full bg-transparent border-none resize-none text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-0 outline-none ring-0 disabled:opacity-50", landing ? "text-base min-h-[28px] max-h-[120px]" : "text-sm min-h-[20px] max-h-[100px]")}
            onInput={(e) => { const t = e.target as HTMLTextAreaElement; t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, landing ? 120 : 100) + "px"; }}
          />
        </div>
        <div className="flex items-center justify-between px-3 pb-3">
          <div className="flex items-center gap-1.5">
            <button className="h-8 w-8 rounded-full hover:bg-gray-100 flex items-center justify-center transition-colors" title="Attach (coming soon)" disabled>
              <Plus className="h-4 w-4 text-gray-400" />
            </button>
            {renderModeSelector()}
          </div>
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || isLoading}
            className={cn("h-9 w-9 rounded-full flex items-center justify-center transition-all shrink-0", input.trim() && !isLoading ? "bg-orange-500 text-white hover:bg-orange-600 shadow-sm" : "bg-gray-100 text-gray-400 cursor-not-allowed")}
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  };

  /* ── Sidebar content panels ── */

  const renderSidebarHistory = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
        <button onClick={() => setSidebarView("main")} className="h-7 w-7 rounded-full hover:bg-gray-100 flex items-center justify-center"><ArrowLeft className="h-4 w-4 text-gray-500" /></button>
        <span className="font-semibold text-gray-800 text-sm">Chat History</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {chatHistory.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <Clock className="h-8 w-8 text-gray-300 mx-auto mb-2" />
            <p className="text-gray-400 text-sm">No conversations yet</p>
            <p className="text-gray-300 text-xs mt-1">Start chatting and your history will appear here</p>
          </div>
        ) : (
          <div className="py-2">
            {chatHistory.map((chat) => (
              <div
                key={chat.id}
                className={cn("group flex items-center gap-2 px-4 py-2.5 hover:bg-gray-50 cursor-pointer transition-colors", activeChatId === chat.id && "bg-orange-50")}
              >
                <button onClick={() => loadChat(chat)} className="flex-1 min-w-0 text-left">
                  <p className={cn("text-sm truncate", activeChatId === chat.id ? "text-orange-600 font-medium" : "text-gray-700")}>{chat.title}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">{new Date(chat.updatedAt).toLocaleDateString()}</p>
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); deleteChat(chat.id); }}
                  className="h-6 w-6 rounded hover:bg-gray-200 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                >
                  <X className="h-3 w-3 text-gray-400" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderSidebarEarn = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
        <button onClick={() => setSidebarView("main")} className="h-7 w-7 rounded-full hover:bg-gray-100 flex items-center justify-center"><ArrowLeft className="h-4 w-4 text-gray-500" /></button>
        <span className="font-semibold text-gray-800 text-sm">Earn LUMI</span>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {/* LUMI Balance */}
        <div className="p-4 rounded-xl bg-gradient-to-br from-orange-50 to-orange-100 border border-orange-200/60">
          <p className="text-xs text-orange-600/70 uppercase tracking-wider font-semibold mb-1">Your Balance</p>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-gray-800">{userStats.lumi_balance.toFixed(2)}</span>
            <span className="text-sm font-semibold text-orange-500">LUMI</span>
          </div>
          <p className="text-xs text-gray-500 mt-2 leading-relaxed">
            LUMI credits are earned daily based on your Lumio token holdings. The more you hold, the more you receive.
          </p>
          {!canAccessAgent && (
            <div className="mt-2 p-2 rounded-lg bg-orange-200/30 border border-orange-200/40">
              <p className="text-[11px] text-orange-700 font-medium">Hold {AGENT_LUMI_THRESHOLD} LUMI to unlock Market Agent mode</p>
            </div>
          )}
        </div>

        {/* How it works */}
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-wider font-semibold mb-2">How You Earn</p>
          <div className="space-y-2">
            <div className="p-3 rounded-xl border border-gray-100">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <Coins className="h-4 w-4 text-orange-500" />
                  <span className="text-sm font-medium text-gray-800">Daily Distribution</span>
                </div>
                <span className="text-xs font-semibold text-orange-500">Daily</span>
              </div>
              <p className="text-xs text-gray-400 ml-6">Credits are distributed daily based on the proportion of Lumio tokens you hold.</p>
            </div>
            <div className="p-3 rounded-xl border border-gray-100">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-orange-500" />
                  <span className="text-sm font-medium text-gray-800">Use Market Agent</span>
                </div>
                <span className="text-xs font-semibold text-orange-500">0.01–1 LUMI</span>
              </div>
              <p className="text-xs text-gray-400 ml-6">Meaningful prompts in Agent mode earn bonus LUMI automatically.</p>
            </div>
            <div className="p-3 rounded-xl border border-gray-100">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-orange-500" />
                  <span className="text-sm font-medium text-gray-800">Refer a Friend</span>
                </div>
                <span className="text-xs font-semibold text-orange-500">+1 LUMI</span>
              </div>
              <p className="text-xs text-gray-400 ml-6">Share your link. Earn 1 LUMI when they connect their wallet.</p>
            </div>
          </div>
        </div>

        {/* Credit usage info */}
        <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
          <p className="text-xs font-semibold text-gray-600 mb-1">Credit Usage</p>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500">Support mode</span>
              <span className="font-medium text-green-600">Free</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500">Agent mode (chat)</span>
              <span className="font-medium text-orange-600">1 credit/message</span>
            </div>
          </div>
          <p className="text-[11px] text-gray-400 mt-1.5">You get {DAILY_CREDITS} daily credits. Support mode doesn't consume any.</p>
        </div>

        {/* Referral Section */}
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-wider font-semibold mb-2">Your Referral Link</p>
          <div className="flex items-center gap-2 p-3 rounded-xl border border-gray-100 bg-gray-50">
            <Share2 className="h-4 w-4 text-gray-400 shrink-0" />
            <code className="flex-1 text-xs text-gray-600 font-mono truncate">lumio.markets/lumio-ai?ref={getReferralCode(walletAddr)}</code>
            <button onClick={copyReferralLink} className="h-7 w-7 rounded hover:bg-gray-200 flex items-center justify-center transition-colors shrink-0">
              {copiedReferral ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5 text-gray-400" />}
            </button>
          </div>
          <div className="flex items-center justify-between mt-2.5 px-1">
            <div className="text-center">
              <p className="text-lg font-bold text-gray-800">{userStats.referral_count}</p>
              <p className="text-[11px] text-gray-400">Referrals</p>
            </div>
            <div className="h-6 w-px bg-gray-200" />
            <div className="text-center">
              <p className="text-lg font-bold text-gray-800">{userStats.referral_lumi}</p>
              <p className="text-[11px] text-gray-400">LUMI Earned</p>
            </div>
            <div className="h-6 w-px bg-gray-200" />
            <div className="text-center">
              <p className="text-lg font-bold text-gray-800">{credits}</p>
              <p className="text-[11px] text-gray-400">Credits Left</p>
            </div>
          </div>
        </div>

        <div className="relative group">
          <p className="text-[11px] text-gray-300 text-center pt-1 cursor-help">LUMI is not for sale — earned through platform activity</p>
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-56 bg-gray-800 text-white text-[10px] leading-relaxed rounded-lg px-3 py-2 shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
            After the Lumio presale concludes, participants can claim their tokens directly through the Launchpad. Your LUMI balance reflects your share of daily distributions.
          </div>
        </div>
      </div>
    </div>
  );

  const renderSidebarSettings = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
        <button onClick={() => setSidebarView("main")} className="h-7 w-7 rounded-full hover:bg-gray-100 flex items-center justify-center"><ArrowLeft className="h-4 w-4 text-gray-500" /></button>
        <span className="font-semibold text-gray-800 text-sm">Settings</span>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {/* App mode */}
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-wider font-semibold mb-2">Appearance</p>
          <div className="flex items-center justify-between p-3 rounded-xl border border-gray-100">
            <div className="flex items-center gap-2">
              <Sun className="h-4 w-4 text-gray-500" />
              <span className="text-sm text-gray-700">Theme</span>
            </div>
            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
              <button className="px-2.5 py-1 rounded-md bg-white text-xs font-medium text-gray-700 shadow-sm">Light</button>
              <button className="px-2.5 py-1 rounded-md text-xs text-gray-400 hover:text-gray-600"><Moon className="h-3 w-3" /></button>
            </div>
          </div>
        </div>

        {/* Mode preference */}
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-wider font-semibold mb-2">Default Mode</p>
          <div className="space-y-1.5">
            {(Object.entries(MODE_CONFIG) as [Mode, (typeof MODE_CONFIG)[Mode]][]).map(([key, cfg]) => {
              const isLocked = key === "agent" && !canAccessAgent;
              return (
                <button
                  key={key}
                  disabled={!cfg.available}
                  onClick={() => { if (cfg.available) handleModeSwitch(key); }}
                  className={cn(
                    "w-full flex items-center gap-2.5 p-3 rounded-xl border text-sm transition-colors text-left",
                    isLocked ? "border-orange-200 bg-orange-50/50 text-gray-500 hover:border-orange-300 cursor-pointer" :
                    mode === key ? "border-orange-300 bg-orange-50 text-orange-600" : "border-gray-100 text-gray-600 hover:border-gray-200",
                    !cfg.available && !isLocked && "opacity-50 cursor-not-allowed"
                  )}
                >
                  {isLocked ? <Lock className="h-4 w-4 shrink-0 text-orange-400" /> : <cfg.icon className="h-4 w-4 shrink-0" />}
                  <div className="flex-1">
                    <span className="font-medium">{cfg.label}</span>
                    <span className="text-xs text-gray-400 ml-1.5">
                      {isLocked ? `Hold ${AGENT_LUMI_THRESHOLD} LUMI to unlock` : cfg.description}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Lumio link */}
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-wider font-semibold mb-2">Platform</p>
          <button
            onClick={() => navigate("/")}
            className="w-full flex items-center justify-between p-3 rounded-xl border border-gray-100 hover:border-orange-200 transition-colors"
          >
            <div className="flex items-center gap-2">
              <ExternalLink className="h-4 w-4 text-orange-500" />
              <span className="text-sm text-gray-700">Go to Lumio Marketplace</span>
            </div>
            <ChevronRight className="h-4 w-4 text-gray-300" />
          </button>
        </div>
      </div>
    </div>
  );

  const renderSidebarDeveloper = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
        <button onClick={() => { setSidebarView("main"); setShowApiDocs(false); }} className="h-7 w-7 rounded-full hover:bg-gray-100 flex items-center justify-center"><ArrowLeft className="h-4 w-4 text-gray-500" /></button>
        <span className="font-semibold text-gray-800 text-sm">{showApiDocs ? "API Documentation" : "Developer"}</span>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">

        {showApiDocs ? (
          /* ───── Full API Documentation ───── */
          <>
            <button onClick={() => setShowApiDocs(false)} className="flex items-center gap-1.5 text-xs text-orange-500 hover:text-orange-600 mb-1">
              <ArrowLeft className="h-3 w-3" /> Back to Developer
            </button>

            {/* Base URL */}
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
              <p className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold mb-1">Base URL</p>
              <code className="text-xs font-mono text-gray-700 break-all">https://lumio.markets/functions/v1</code>
            </div>

            {/* Authentication */}
            <div className="p-4 rounded-xl border border-gray-100">
              <p className="font-semibold text-gray-800 text-sm mb-2">Authentication</p>
              <p className="text-xs text-gray-500 mb-3">All requests require your API key in the Authorization header.</p>
              <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
                <pre className="text-[11px] text-green-400 font-mono whitespace-pre">{`Authorization: Bearer lm_sk_your_key_here
Content-Type: application/json`}</pre>
              </div>
            </div>

            {/* Modes */}
            <div className="p-4 rounded-xl border border-gray-100">
              <p className="font-semibold text-gray-800 text-sm mb-2">Modes</p>
              <p className="text-xs text-gray-500 mb-3">The API exposes two operational modes.</p>
              <div className="space-y-2">
                <div className="p-2.5 rounded-lg bg-green-50 border border-green-100">
                  <p className="text-xs font-semibold text-green-700">support <span className="font-normal text-green-600">— Free</span></p>
                  <p className="text-[11px] text-green-600 mt-0.5">Guidance, diagnostics & how-to. No actions emitted.</p>
                </div>
                <div className="p-2.5 rounded-lg bg-orange-50 border border-orange-100">
                  <p className="text-xs font-semibold text-orange-700">agent <span className="font-normal text-orange-600">— 2–5 credits / message</span></p>
                  <p className="text-[11px] text-orange-600 mt-0.5">Full execution: returns action blocks for marketplace, launchpad &amp; token operations. Requires holding {AGENT_LUMI_THRESHOLD} LUMI.</p>
                </div>
              </div>
            </div>

            {/* POST /lumio-ai-chat */}
            <div className="p-4 rounded-xl border border-gray-100">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[10px] font-bold text-green-600 bg-green-50 px-1.5 py-0.5 rounded">POST</span>
                <code className="text-xs font-mono text-gray-700">/lumio-ai-chat</code>
              </div>
              <p className="text-xs text-gray-500 mb-3">Send a conversational message. In <code className="bg-gray-100 px-1 rounded text-[10px]">agent</code> mode the response may include executable action blocks.</p>
              <p className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold mb-1">Request Body</p>
              <div className="bg-gray-900 rounded-lg p-3 mb-3 overflow-x-auto">
                <pre className="text-[11px] text-green-400 font-mono whitespace-pre">{`{
  "messages": [
    { "role": "user", "content": "List NFT #42 from 0xABC for 0.5 G" }
  ],
  "mode": "agent",
  "wallet_address": "0xYourWallet",

  // optional — white-label your own contracts
  "custom_contracts": {
    "marketplace": "0xYourMarketplaceContract",
    "factory":     "0xYourFactoryContract",
    "marketplace_name": "My NFT Market",
    "marketplace_url":  "https://mynftmarket.io",
    "native_currency": "G"
  }
}`}</pre>
              </div>
              <p className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold mb-1">Response</p>
              <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
                <pre className="text-[11px] text-green-400 font-mono whitespace-pre">{`{
  "reply": "I'll list NFT #42 for 0.5 G...",
  "actions": [
    {
      "type": "list_nft",
      "label": "List NFT #42",
      "params": {
        "collection_address": "0xABC",
        "token_id": "42",
        "price": "0.5"
      }
    }
  ]
}`}</pre>
              </div>
            </div>

            {/* Action Types Reference */}
            <div className="p-4 rounded-xl border border-orange-200 bg-orange-50/30">
              <p className="font-semibold text-gray-800 text-sm mb-2">Action Types</p>
              <p className="text-xs text-gray-500 mb-3">
                Actions returned by <code className="bg-gray-100 px-1 rounded text-[10px]">agent</code> mode. Each has a <code className="bg-gray-100 px-1 rounded text-[10px]">type</code>, <code className="bg-gray-100 px-1 rounded text-[10px]">params</code>, and optional <code className="bg-gray-100 px-1 rounded text-[10px]">estimatedCost</code>.
              </p>
              <div className="space-y-3 text-xs">
                <div>
                  <p className="font-semibold text-gray-700 mb-1">Marketplace (Lumio Factory Collections)</p>
                  <div className="space-y-0.5 text-[11px] text-gray-500 font-mono">
                    <p><span className="text-orange-600">list_nft</span> — List an NFT for sale</p>
                    <p><span className="text-orange-600">delist_nft</span> — Remove a listing</p>
                    <p><span className="text-orange-600">buy_nft</span> — Purchase a listed NFT</p>
                    <p><span className="text-orange-600">make_offer</span> — Make an offer on an NFT</p>
                    <p><span className="text-orange-600">accept_offer</span> — Accept an existing offer</p>
                    <p><span className="text-orange-600">cancel_offer</span> — Cancel your offer</p>
                    <p><span className="text-orange-600">make_collection_offer</span> — Collection-wide offer</p>
                    <p><span className="text-orange-600">create_auction</span> — Start an auction</p>
                    <p><span className="text-orange-600">place_bid</span> — Place a bid on an auction</p>
                  </div>
                </div>
                <div>
                  <p className="font-semibold text-gray-700 mb-1">Open Market (External NFTs)</p>
                  <div className="space-y-0.5 text-[11px] text-gray-500 font-mono">
                    <p><span className="text-orange-600">open_market_list</span> — List an external NFT</p>
                    <p><span className="text-orange-600">open_market_buy</span> — Buy an external NFT</p>
                    <p><span className="text-orange-600">open_market_offer</span> — Offer on an external NFT</p>
                  </div>
                </div>
                <div>
                  <p className="font-semibold text-gray-700 mb-1">Launchpad (Token Factory)</p>
                  <div className="space-y-0.5 text-[11px] text-gray-500 font-mono">
                    <p><span className="text-orange-600">create_token</span> — Deploy a new ERC-20 token</p>
                    <p><span className="text-orange-600">create_presale</span> — Create a token presale</p>
                    <p><span className="text-orange-600">contribute_presale</span> — Contribute to a presale</p>
                  </div>
                </div>
                <div>
                  <p className="font-semibold text-gray-700 mb-1">Read-Only / Search</p>
                  <div className="space-y-0.5 text-[11px] text-gray-500 font-mono">
                    <p><span className="text-blue-600">search_collections</span> — Find NFT collections</p>
                    <p><span className="text-blue-600">search_nfts</span> — Find specific NFTs</p>
                    <p><span className="text-blue-600">get_floor_price</span> — Collection floor prices</p>
                    <p><span className="text-blue-600">get_portfolio</span> — Wallet portfolio analysis</p>
                    <p><span className="text-blue-600">navigate</span> — Deep-link to a page</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Token Creation Params */}
            <div className="p-4 rounded-xl border border-gray-100">
              <p className="font-semibold text-gray-800 text-sm mb-2">create_token Params</p>
              <p className="text-xs text-gray-500 mb-2">Full parameter set for token deployment via the Launchpad.</p>
              <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
                <pre className="text-[11px] text-green-400 font-mono whitespace-pre">{`{
  "name": "MyToken",
  "symbol": "MTK",
  "initialSupply": "1000000",
  "maxSupply": "10000000",
  "features": {
    "mintable": true,
    "burnable": true,
    "pausable": false,
    "taxOnTransferBps": 200,
    "taxReceiver": "0x...",
    "burnOnTransferBps": 0,
    "hasReflections": false,
    "reflectionBps": 0
  }
}`}</pre>
              </div>
              <p className="text-[11px] text-gray-400 mt-2">Bps = basis points (100 = 1%). Deploy fee: 2000 G.</p>
            </div>

            {/* Presale Params */}
            <div className="p-4 rounded-xl border border-gray-100">
              <p className="font-semibold text-gray-800 text-sm mb-2">create_presale Params</p>
              <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
                <pre className="text-[11px] text-green-400 font-mono whitespace-pre">{`{
  "tokenAddress": "0x...",
  "softCap": "1000",
  "hardCap": "5000",
  "minContribution": "10",
  "maxContribution": "500",
  "presaleRate": "100",
  "listingRate": "80",
  "startTime": 1720000000,
  "endTime": 1720600000,
  "liquidityPercent": 60,
  "liquidityLockDays": 180,
  "whitelistEnabled": false
}`}</pre>
              </div>
              <p className="text-[11px] text-gray-400 mt-2">Presale creation fee: 4000 G.</p>
            </div>

            {/* Action Execution Flow */}
            <div className="p-4 rounded-xl border border-gray-100">
              <p className="font-semibold text-gray-800 text-sm mb-2">Execution Flow</p>
              <p className="text-xs text-gray-500 mb-2">How to handle actions returned by the API:</p>
              <ol className="text-[11px] text-gray-500 space-y-1.5 list-decimal list-inside">
                <li>Send a prompt in <code className="bg-gray-100 px-1 rounded">agent</code> mode</li>
                <li>Parse <code className="bg-gray-100 px-1 rounded">actions[]</code> from the response</li>
                <li>Present the action to the user for confirmation</li>
                <li>Map the action <code className="bg-gray-100 px-1 rounded">type</code> to a contract call on your side</li>
                <li>Execute the on-chain transaction (you sign with your own wallet)</li>
                <li>Send a follow-up message with the tx hash for auto-continuation</li>
              </ol>
              <div className="bg-gray-900 rounded-lg p-3 mt-3 overflow-x-auto">
                <pre className="text-[11px] text-green-400 font-mono whitespace-pre">{`// After tx success, continue the conversation:
{
  "messages": [
    ...history,
    {
      "role": "user",
      "content": "Transaction submitted: 0xhash — what next?"
    }
  ],
  "mode": "agent"
}`}</pre>
              </div>
            </div>

            {/* GET /v1/market/stats */}
            <div className="p-4 rounded-xl border border-gray-100">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">GET</span>
                <code className="text-xs font-mono text-gray-700">/v1/market/stats</code>
              </div>
              <p className="text-xs text-gray-500 mb-3">Retrieve aggregated marketplace statistics including floor prices, volume, and holder counts.</p>
              <p className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold mb-1">Query Parameters</p>
              <div className="space-y-1 mb-3">
                <div className="flex gap-2 text-xs">
                  <code className="font-mono text-orange-600 shrink-0">collection</code>
                  <span className="text-gray-400">- Contract address (optional, omit for all)</span>
                </div>
              </div>
              <p className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold mb-1">Response</p>
              <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
                <pre className="text-[11px] text-green-400 font-mono whitespace-pre">{`{
  "floorPrice": "0.15",
  "totalVolume": "245.8",
  "holders": 1432,
  "listed": 89
}`}</pre>
              </div>
            </div>

            {/* GET /v1/portfolio */}
            <div className="p-4 rounded-xl border border-gray-100">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">GET</span>
                <code className="text-xs font-mono text-gray-700">/v1/portfolio/{"{wallet}"}</code>
              </div>
              <p className="text-xs text-gray-500 mb-3">Fetch a portfolio breakdown for any wallet address on Gravity chain.</p>
              <p className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold mb-1">Response</p>
              <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
                <pre className="text-[11px] text-green-400 font-mono whitespace-pre">{`{
  "wallet": "0xabc...",
  "totalNfts": 24,
  "estimatedValue": "4.2",
  "collections": [
    { "name": "...", "count": 3 }
  ]
}`}</pre>
              </div>
            </div>

            {/* Credit System */}
            <div className="p-4 rounded-xl border border-gray-100">
              <p className="font-semibold text-gray-800 text-sm mb-2">Credit System</p>
              <div className="space-y-2 text-xs text-gray-500">
                <p>Each <code className="bg-gray-100 px-1 rounded">agent</code> mode request costs <strong>1 credit</strong>. Support mode is free and unlimited.</p>
                <p>Credits are distributed daily based on your Lumio token holdings — they are not purchasable.</p>
                <p>Free users receive <strong>{DAILY_CREDITS} credits/day</strong> during the beta period.</p>
                <p>Holding <strong>{AGENT_LUMI_THRESHOLD}+ LUMI</strong> unlocks agent mode. You keep earning credits proportionally to your token share.</p>
              </div>
            </div>

            {/* Quick Start cURL */}
            <div className="p-4 rounded-xl border border-orange-200 bg-orange-50/30">
              <p className="font-semibold text-gray-800 text-sm mb-2">Quick Start (cURL)</p>
              <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
                <pre className="text-[11px] text-green-400 font-mono whitespace-pre">{`curl -X POST \\
  https://lumio.markets/functions/v1/lumio-ai-chat \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "messages": [{"role":"user","content":"Deploy a token called DEMO with 1M supply"}],
    "mode": "agent",
    "wallet_address": "0xYourWallet"
  }'`}</pre>
              </div>
            </div>

            {/* JavaScript/TypeScript Example */}
            <div className="p-4 rounded-xl border border-gray-100">
              <p className="font-semibold text-gray-800 text-sm mb-2">JavaScript / TypeScript</p>
              <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
                <pre className="text-[11px] text-green-400 font-mono whitespace-pre">{`const res = await fetch(
  "https://lumio.markets/functions/v1/lumio-ai-chat",
  {
    method: "POST",
    headers: {
      Authorization: "Bearer " + API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages: [{ role: "user", content: "List my NFT #5 for 2 G" }],
      mode: "agent",
      wallet_address: walletAddress,
    }),
  }
);
const data = await res.json();

// Handle the AI reply
console.log(data.reply);

// Execute any returned actions
if (data.actions?.length) {
  for (const action of data.actions) {
    // action.params always contains marketplace_contract
    // and factory_contract when custom_contracts was passed
    console.log(action.type, action.params);
    // Map to your wagmi writeContract() calls...
  }
}`}</pre>
              </div>
            </div>

            {/* White-label / Custom Contracts */}
            <div className="p-4 rounded-xl border border-purple-200 bg-purple-50/30">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-purple-600 font-bold text-xs">WHITE-LABEL</span>
                <p className="font-semibold text-gray-800 text-sm">Custom Contracts</p>
              </div>
              <p className="text-xs text-gray-500 mb-3 leading-relaxed">
                Pass <code className="bg-gray-100 px-1 rounded text-[10px]">custom_contracts</code> to hook the AI into your own factory and marketplace contracts.
                The AI switches identity, references your URLs, and injects <code className="bg-gray-100 px-1 rounded text-[10px]">marketplace_contract</code> into every action it returns — so you know exactly which contract to call.
              </p>
              <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto mb-3">
                <pre className="text-[11px] text-green-400 font-mono whitespace-pre">{`// White-label example — your marketplace, our AI
const res = await fetch(
  "https://lumio.markets/functions/v1/lumio-ai-chat",
  {
    method: "POST",
    headers: {
      Authorization: "Bearer " + API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages: [{ role: "user", content: "Buy cheapest NFT in collection 0x123" }],
      mode: "agent",
      wallet_address: userWallet,
      custom_contracts: {
        marketplace:      "0xYourMarketplaceContract",
        factory:          "0xYourFactoryContract",
        marketplace_name: "My NFT Market",
        marketplace_url:  "https://mynftmarket.io",
        native_currency:  "G",
      },
    }),
  }
);
const { reply, actions } = await res.json();

// Action params now include your contract addresses:
// actions[0] = {
//   type: "buy_nft",
//   params: {
//     collection_address: "0x123",
//     token_id: "7",
//     price: "0.5",
//     marketplace_contract: "0xYourMarketplaceContract"  ← injected
//   }
// }`}</pre>
              </div>
              <div className="space-y-1.5 text-[11px] text-gray-500">
                <p className="font-semibold text-gray-700 text-xs">custom_contracts fields</p>
                <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                  <code className="text-orange-500 font-mono">marketplace</code><span>Your marketplace contract address — injected into all buy/list/offer actions</span>
                  <code className="text-orange-500 font-mono">factory</code><span>Your factory contract address — injected into all deploy/mint actions</span>
                  <code className="text-orange-500 font-mono">marketplace_name</code><span>Override the AI's marketplace identity (e.g. "SuperNFT Market")</span>
                  <code className="text-orange-500 font-mono">marketplace_url</code><span>Base URL for your marketplace — used in AI responses</span>
                  <code className="text-orange-500 font-mono">native_currency</code><span>Chain currency symbol (default: "G")</span>
                  <code className="text-orange-500 font-mono">custom_collections</code><span>Optional string[] — restrict the AI to specific collection addresses</span>
                </div>
              </div>
            </div>

            {/* Rate Limits */}
            <div className="p-4 rounded-xl border border-gray-100">
              <p className="font-semibold text-gray-800 text-sm mb-2">Rate Limits & Errors</p>
              <div className="space-y-2 text-xs text-gray-500">
                <div className="flex items-start gap-2">
                  <span className="font-mono text-orange-500 shrink-0">60 req/min</span>
                  <span>per API key. Exceeding returns <code className="bg-gray-100 px-1 rounded">429 Too Many Requests</code></span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-mono text-red-400 shrink-0">401</span>
                  <span>Missing or invalid API key</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-mono text-red-400 shrink-0">402</span>
                  <span>No credits remaining (agent mode only)</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-mono text-red-400 shrink-0">403</span>
                  <span>Insufficient LUMI balance for agent mode</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-mono text-red-400 shrink-0">500</span>
                  <span>Internal server error — retry with exponential backoff</span>
                </div>
              </div>
            </div>

            {/* Contracts Reference */}
            <div className="p-4 rounded-xl border border-gray-100">
              <p className="font-semibold text-gray-800 text-sm mb-2">Contract Addresses (Gravity)</p>
              <p className="text-xs text-gray-500 mb-2">Configure these in your integration. All on chainId 1625.</p>
              <div className="space-y-1.5 text-[11px] font-mono text-gray-500">
                <div><span className="text-gray-700 font-sans font-medium">Marketplace V2:</span> <span className="break-all">0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140</span></div>
                <div><span className="text-gray-700 font-sans font-medium">Open Market V2:</span> <span className="break-all">0x041e455Ab27EDc47b46592dBCEF4f43415029daD</span></div>
                <div><span className="text-gray-700 font-sans font-medium">Factory V2:</span> <span className="break-all">0xBB2ae18a5c1321B2952e8b0d80f927b9B5a67926</span></div>
                <div><span className="text-gray-700 font-sans font-medium">Factory V3:</span> <span className="break-all">0x84dC5408d7f500821f5Ef6ca61d9f2bD091293B</span></div>
                <div><span className="text-gray-700 font-sans font-medium">RPC:</span> <span className="break-all">https://rpc.gravity.xyz</span></div>
                <div><span className="text-gray-700 font-sans font-medium">Explorer:</span> <span className="break-all">https://explorer.gravity.xyz</span></div>
              </div>
            </div>

            <p className="text-[11px] text-gray-300 text-center pb-2">
              Open source — contributions welcome on GitHub
            </p>
          </>
        ) : (
          /* ───── Developer Main View ───── */
          <>
            {/* API overview */}
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
              <div className="flex items-center gap-2 mb-2">
                <Code2 className="h-4 w-4 text-orange-500" />
                <span className="font-semibold text-gray-800 text-sm">Market Agent API</span>
              </div>
              <p className="text-xs text-gray-500 leading-relaxed">
                Access Market Agent programmatically. Build bots, integrations, and tools on top of the marketplace intelligence layer.
              </p>
            </div>

            {/* NFT Gate */}
            {gateConfig.gate_enabled && gateConfig.gate_api && gateConfig.collection_address ? (
            <div className={cn(
              "p-4 rounded-xl border",
              hasGenesisNft ? "border-green-200 bg-green-50/50" : "border-orange-200 bg-orange-50/50"
            )}>
              <div className="flex items-center gap-2 mb-2">
                <Shield className={cn("h-4 w-4", hasGenesisNft ? "text-green-500" : "text-orange-500")} />
                <span className="font-semibold text-gray-800 text-sm">NFT-Gated Access</span>
              </div>
              {!nftChecked ? (
                <>
                  <p className="text-xs text-gray-500 leading-relaxed mb-3">
                    Hold a <strong>{gateConfig.collection_name || "required"}</strong> NFT to unlock API access.{" "}
                    <a href={`https://lumio.markets/live/${gateConfig.collection_address}`} target="_blank" rel="noopener noreferrer" className="underline text-orange-500 font-semibold hover:text-orange-600">Get one here →</a>
                  </p>
                  {!isConnected ? (
                    <p className="text-xs text-orange-600 font-medium">Connect your wallet to check eligibility</p>
                  ) : (
                    <button
                      onClick={checkNftEligibility}
                      disabled={nftCheckLoading}
                      className="w-full py-2 bg-orange-500 text-white rounded-lg text-sm font-semibold hover:bg-orange-600 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
                    >
                      {nftCheckLoading ? <><Loader2 className="h-4 w-4 animate-spin" /> Checking...</> : "Check Eligibility"}
                    </button>
                  )}
                </>
              ) : hasGenesisNft ? (
                <div className="flex items-center gap-2 text-green-600">
                  <Check className="h-4 w-4" />
                  <span className="text-xs font-semibold">Eligible — You hold a {gateConfig.collection_name || "required"} NFT</span>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-red-500 mb-2">
                    <AlertCircle className="h-4 w-4" />
                    <span className="text-xs font-semibold">No {gateConfig.collection_name || "required"} NFT found in your wallet</span>
                  </div>
                  <p className="text-[11px] text-gray-400 mb-2">
                    You need to hold at least one {gateConfig.collection_name || "required"} NFT to generate API keys.
                  </p>
                  {gateConfig.collection_address && (
                    <a
                      href={`https://lumio.markets/live/${gateConfig.collection_address}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2 border border-orange-300 text-orange-600 rounded-lg text-xs font-semibold hover:bg-orange-50 transition-colors flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="h-3 w-3" /> Get NFT to Unlock
                    </a>
                  )}
                </>
              )}
            </div>
            ) : (
              <div className="p-4 rounded-xl border border-green-200 bg-green-50/50">
                <div className="flex items-center gap-2 text-green-600">
                  <Check className="h-4 w-4" />
                  <span className="text-xs font-semibold">API access is open — no NFT required</span>
                </div>
              </div>
            )}

            {/* API Key */}
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider font-semibold mb-2">Your API Key</p>
              {apiKey ? (
                <>
                  <div className="flex items-center gap-2 p-3 rounded-xl border border-green-200 bg-green-50/50">
                    <Key className="h-4 w-4 text-green-500 shrink-0" />
                    <code className="flex-1 text-xs text-gray-700 font-mono truncate">{apiKey}</code>
                    <button onClick={copyApiKey} className="h-7 w-7 rounded hover:bg-green-100 flex items-center justify-center transition-colors shrink-0">
                      {copiedApi ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5 text-gray-400" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-green-500 mt-1.5">Active — keep this key secret</p>
                </>
              ) : (hasGenesisNft || !(gateConfig.gate_enabled && gateConfig.gate_api)) ? (
                <button
                  onClick={handleGenerateApiKey}
                  className="w-full py-2.5 bg-orange-500 text-white rounded-lg text-sm font-semibold hover:bg-orange-600 transition-colors flex items-center justify-center gap-2"
                >
                  <Key className="h-4 w-4" /> Generate API Key
                </button>
              ) : (
                <div className="flex items-center gap-2 p-3 rounded-xl border border-gray-100 bg-gray-50">
                  <Lock className="h-4 w-4 text-gray-300 shrink-0" />
                  <span className="text-xs text-gray-400">
                    {gateConfig.gate_enabled && gateConfig.gate_api
                      ? `Hold a ${gateConfig.collection_name || "required"} NFT to generate a key`
                      : "Generate a key to start building"}
                  </span>
                </div>
              )}
            </div>

            {/* Endpoints */}
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider font-semibold mb-2">Endpoints</p>
              <div className="space-y-2">
                <div className="p-3 rounded-xl border border-gray-100">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold text-green-600 bg-green-50 px-1.5 py-0.5 rounded">POST</span>
                    <code className="text-xs text-gray-600 font-mono">/lumio-ai-chat</code>
                  </div>
                  <p className="text-[11px] text-gray-400">Chat + executable action blocks (agent mode)</p>
                </div>
                <div className="p-3 rounded-xl border border-gray-100">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">GET</span>
                    <code className="text-xs text-gray-600 font-mono">/v1/market/stats</code>
                  </div>
                  <p className="text-[11px] text-gray-400">Collection stats and floor prices</p>
                </div>
                <div className="p-3 rounded-xl border border-gray-100">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">GET</span>
                    <code className="text-xs text-gray-600 font-mono">/v1/portfolio/{"{wallet}"}</code>
                  </div>
                  <p className="text-[11px] text-gray-400">Portfolio analysis for any wallet</p>
                </div>
              </div>
            </div>

            {/* Supported Actions */}
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider font-semibold mb-2">Agent Actions</p>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <span className="text-gray-500 bg-gray-50 rounded px-2 py-1">list_nft</span>
                <span className="text-gray-500 bg-gray-50 rounded px-2 py-1">buy_nft</span>
                <span className="text-gray-500 bg-gray-50 rounded px-2 py-1">make_offer</span>
                <span className="text-gray-500 bg-gray-50 rounded px-2 py-1">create_auction</span>
                <span className="text-gray-500 bg-gray-50 rounded px-2 py-1">create_token</span>
                <span className="text-gray-500 bg-gray-50 rounded px-2 py-1">create_presale</span>
              </div>
              <p className="text-[10px] text-gray-300 mt-1.5">+12 more in full docs</p>
            </div>

            {/* View Full Docs button */}
            <button
              onClick={() => setShowApiDocs(true)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-orange-200 text-orange-600 text-sm font-semibold hover:bg-orange-50 transition-colors"
            >
              <BookOpen className="h-4 w-4" /> View Integration Docs
            </button>

            <p className="text-[11px] text-gray-300 text-center">Open source API — build anything</p>
          </>
        )}
      </div>
    </div>
  );

  const renderSidebarMain = () => (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 shrink-0">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-orange-100 flex items-center justify-center">
            <img src={lumioLogo} className="h-3.5 w-3.5" alt="" />
          </div>
          <span className="font-bold text-gray-800 text-sm">Market Agent</span>
        </div>
        <button onClick={() => setSidebarOpen(false)} className="h-7 w-7 rounded-full hover:bg-gray-100 flex items-center justify-center transition-colors">
          <X className="h-4 w-4 text-gray-400" />
        </button>
      </div>

      {/* New Chat */}
      <div className="px-3 pt-3 shrink-0">
        <button
          onClick={() => { startNewChat(); setSidebarOpen(false); }}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-orange-50 hover:bg-orange-100 transition-colors text-gray-700 font-medium text-sm border border-orange-200/50"
        >
          <Plus className="h-4 w-4 text-orange-500" />
          New Chat
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 mt-3 space-y-0.5 overflow-y-auto">
        <button onClick={() => setSidebarView("history")} className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-gray-50 transition-colors text-gray-600 text-sm">
          <div className="flex items-center gap-2.5"><Clock className="h-4 w-4" />Chat History</div>
          {chatHistory.length > 0 && <span className="text-[11px] text-gray-400 bg-gray-100 rounded-full px-1.5 py-0.5">{chatHistory.length}</span>}
        </button>
        <button onClick={() => setSidebarView("earn")} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-gray-50 transition-colors text-gray-600 text-sm">
          <Gift className="h-4 w-4" />Earn LUMI
        </button>
        <button onClick={() => setSidebarView("developer")} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-gray-50 transition-colors text-gray-600 text-sm">
          <Code2 className="h-4 w-4" />Developer
        </button>
        <button onClick={() => setSidebarView("settings")} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-gray-50 transition-colors text-gray-600 text-sm">
          <Settings className="h-4 w-4" />Settings
        </button>
      </nav>

      {/* Premium card */}
      <div className="mx-3 mb-2 p-3 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shrink-0">
        <div className="flex items-center gap-2 mb-1.5">
          <Crown className="h-4 w-4" />
          <span className="font-semibold text-sm">Go Premium</span>
        </div>
        <p className="text-white/80 text-xs leading-relaxed mb-2.5">Unlimited credits, priority responses & exclusive features.</p>
        <button
          onClick={() => setShowPremiumDialog(true)}
          className="w-full py-2 bg-white text-orange-600 rounded-lg text-sm font-semibold hover:bg-white/90 transition-colors"
        >
          Upgrade
        </button>
      </div>

      {/* Credits & LUMI bar */}
      <div className="px-4 py-3 border-t border-gray-100 shrink-0">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs text-gray-500">LUMI Balance</span>
          <span className="text-sm font-semibold text-orange-600">{userStats.lumi_balance.toFixed(2)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-500">Daily Credits</span>
          <div className="flex items-center gap-1">
            <Zap className="h-3 w-3 text-orange-500" />
            <span className="text-sm font-semibold text-gray-800">{credits}/{DAILY_CREDITS}</span>
          </div>
        </div>
        <div className="mt-1.5 h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div className="h-full bg-orange-500 rounded-full transition-all" style={{ width: `${(credits / DAILY_CREDITS) * 100}%` }} />
        </div>
      </div>
    </div>
  );

  /* ═══════════ RENDER ═══════════ */
  return (
    <>
    {/* Agent Gate Dialog — shown on click when user doesn't hold enough LUMI */}
    {showAgentGateDialog && (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowAgentGateDialog(false)}>
        <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full mx-4 overflow-hidden" onClick={(e) => e.stopPropagation()}>
          <div className="bg-gradient-to-br from-orange-500 to-orange-600 p-5 text-center">
            <Lock className="h-8 w-8 text-white mx-auto mb-2" />
            <h2 className="text-xl font-bold text-white">Market Agent Locked</h2>
            <p className="text-white/80 text-sm mt-1">Hold {AGENT_LUMI_THRESHOLD} LUMI to unlock</p>
          </div>
          <div className="p-5 space-y-4">
            <div className="p-3 rounded-xl bg-orange-50 border border-orange-200/60 text-center">
              <p className="text-xs text-gray-500 mb-1">Your LUMI Balance</p>
              <p className="text-xl font-bold text-gray-800">{userStats.lumi_balance.toFixed(2)} <span className="text-sm font-semibold text-orange-500">LUMI</span></p>
              <div className="mt-2 h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-orange-500 rounded-full transition-all" style={{ width: `${Math.min((userStats.lumi_balance / AGENT_LUMI_THRESHOLD) * 100, 100)}%` }} />
              </div>
              <p className="text-[11px] text-gray-400 mt-1">{Math.max(0, AGENT_LUMI_THRESHOLD - userStats.lumi_balance).toFixed(0)} more LUMI needed</p>
            </div>
            <div className="space-y-2 text-xs text-gray-500">
              <p className="font-medium text-gray-700 text-sm">How to earn LUMI:</p>
              <div className="flex items-start gap-2">
                <Coins className="h-3.5 w-3.5 text-orange-500 shrink-0 mt-0.5" />
                <span>Hold Lumio tokens — credits are distributed daily based on your share</span>
              </div>
              <div className="flex items-start gap-2">
                <MessageCircle className="h-3.5 w-3.5 text-orange-500 shrink-0 mt-0.5" />
                <span>Use Support mode (free) to earn bonus LUMI from quality prompts</span>
              </div>
              <div className="flex items-start gap-2">
                <Users className="h-3.5 w-3.5 text-orange-500 shrink-0 mt-0.5" />
                <span>Refer friends — earn +1 LUMI per referral</span>
              </div>
            </div>
            <div className="relative group">
              <p className="text-[10px] text-gray-300 text-center cursor-help">LUMI is not for sale — earned through platform participation</p>
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 w-52 bg-gray-800 text-white text-[10px] leading-relaxed rounded-lg px-3 py-2 shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
                After the Lumio presale concludes, participants can claim their tokens via the Launchpad.
              </div>
            </div>
            <button
              onClick={() => setShowAgentGateDialog(false)}
              className="w-full py-2.5 bg-orange-500 text-white rounded-xl text-sm font-semibold hover:bg-orange-600 transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Premium Dialog */}
    {showPremiumDialog && (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowPremiumDialog(false)}>
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 overflow-hidden" onClick={(e) => e.stopPropagation()}>
          <div className="bg-gradient-to-br from-orange-500 to-orange-600 p-6 text-center">
            <Crown className="h-10 w-10 text-white mx-auto mb-3" />
            <h2 className="text-2xl font-bold text-white">Go Premium</h2>
            <p className="text-white/80 text-sm mt-1">Unlock the full power of Market Agent</p>
          </div>
          <div className="p-6 space-y-4">
            <div className="space-y-3">
              {[
                { icon: Zap, text: "Unlimited daily credits" },
                { icon: Crown, text: "Priority AI responses" },
                { icon: Code2, text: "Advanced API access" },
                { icon: Shield, text: "Early access to new features" },
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
                    <item.icon className="h-4 w-4 text-orange-500" />
                  </div>
                  <span className="text-sm text-gray-700">{item.text}</span>
                </div>
              ))}
            </div>
            <div className="p-4 rounded-xl bg-orange-50 border border-orange-200/60 text-center">
              <p className="text-xs text-orange-600/70 uppercase tracking-wider font-semibold mb-1">Premium Card</p>
              <p className="text-sm text-gray-600 leading-relaxed">
                Purchase a <strong className="text-orange-600">Lumio Premium Card NFT</strong> to unlock unlimited access.
                Premium Cards are available on the Lumio Marketplace.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowPremiumDialog(false)}
                className="flex-1 py-2.5 border border-gray-200 text-gray-600 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors"
              >
                Maybe Later
              </button>
              <button
                onClick={() => { setShowPremiumDialog(false); navigate("/collections"); }}
                className="flex-1 py-2.5 bg-orange-500 text-white rounded-xl text-sm font-semibold hover:bg-orange-600 transition-colors"
              >
                Browse Cards
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
    <div className="h-screen bg-orange-50 flex relative overflow-hidden">
      {/* Overlay */}
      {sidebarOpen && <div className="fixed inset-0 bg-black/30 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar */}
      <div
        className={cn(
          "fixed z-50 top-0 left-0 h-screen bg-white border-r border-gray-200/80 transition-all duration-300 ease-in-out overflow-hidden",
          sidebarOpen ? "w-64 translate-x-0 shadow-xl md:shadow-none" : "w-0 md:w-[52px] -translate-x-full md:translate-x-0"
        )}
      >
        {/* Collapsed rail */}
        <div className={cn("flex-col items-center py-3 gap-1 h-full", sidebarOpen ? "hidden" : "hidden md:flex")}>
          <button onClick={() => setSidebarOpen(true)} className="h-10 w-10 rounded-full hover:bg-orange-100 flex items-center justify-center transition-colors" title="Expand menu">
            <Menu className="h-5 w-5 text-gray-500" />
          </button>
          <button onClick={startNewChat} className="h-10 w-10 rounded-full hover:bg-orange-100 flex items-center justify-center transition-colors" title="New chat">
            <Pencil className="h-[18px] w-[18px] text-gray-500" />
          </button>
          <div className="flex-1" />
          <button onClick={() => openSidebar("developer")} className="h-10 w-10 rounded-full hover:bg-orange-100 flex items-center justify-center transition-colors" title="Developer">
            <Code2 className="h-5 w-5 text-gray-500" />
          </button>
          <button onClick={() => openSidebar("settings")} className="h-10 w-10 rounded-full hover:bg-orange-100 flex items-center justify-center transition-colors" title="Settings">
            <Settings className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {/* Expanded sidebar */}
        <div className={cn("h-full overflow-hidden", sidebarOpen ? "block w-64" : "hidden")}>
          {sidebarView === "main" && renderSidebarMain()}
          {sidebarView === "history" && renderSidebarHistory()}
          {sidebarView === "earn" && renderSidebarEarn()}
          {sidebarView === "settings" && renderSidebarSettings()}
          {sidebarView === "developer" && renderSidebarDeveloper()}
        </div>
      </div>

      {/* Main */}
      <div className={cn("flex-1 flex flex-col min-w-0 h-screen transition-all duration-300", sidebarOpen ? "md:ml-64" : "md:ml-[52px]")}>
        {/* Top bar */}
        <div className="sticky top-0 z-30 bg-orange-50 flex items-center justify-between px-3 md:px-6 py-2 md:py-3 shrink-0 border-b border-orange-100/50">
          <div className="flex items-center gap-1.5 md:gap-2">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="h-8 w-8 md:h-9 md:w-9 rounded-full hover:bg-orange-100 flex items-center justify-center transition-colors md:hidden">
              <Menu className="h-5 w-5 text-gray-600" />
            </button>
            <button onClick={() => navigate(-1)} className="hidden md:flex h-9 w-9 rounded-full hover:bg-orange-100 items-center justify-center transition-colors">
              <ArrowLeft className="h-5 w-5 text-gray-600" />
            </button>
            <img src={lumioLogo} className="h-6 w-6 md:hidden animate-color-shimmer" alt="Lumio AI" />
            <span className="font-semibold text-gray-800 text-base md:text-lg tracking-tight">Market Agent</span>
          </div>
          <div className="flex items-center gap-1.5 md:gap-2.5">
            {hasConversation && (
              <button onClick={startNewChat} className="md:hidden h-7 w-7 rounded-full hover:bg-orange-100 flex items-center justify-center transition-colors" title="New chat">
                <Pencil className="h-3.5 w-3.5 text-gray-500" />
              </button>
            )}
            <span className="hidden sm:inline bg-orange-100 text-orange-600 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider">beta</span>
            {lastReward !== null && (
              <span className="text-[10px] md:text-xs font-semibold text-green-600 bg-green-50 px-1.5 md:px-2 py-0.5 rounded-md animate-pulse">+{lastReward} LUMI</span>
            )}
            <div className="flex items-center gap-1 md:gap-1.5 bg-white rounded-full px-2 md:px-3 py-1 md:py-1.5 shadow-sm border border-orange-200/50">
              <Coins className="h-3 md:h-3.5 w-3 md:w-3.5 text-orange-500" />
              <span className="text-gray-800 text-xs md:text-sm font-semibold">{userStats.lumi_balance.toFixed(2)}</span>
              <span className="text-gray-400 text-[10px] md:text-xs hidden sm:inline">LUMI</span>
            </div>
            <div className="flex items-center gap-1 md:gap-1.5 bg-white rounded-full px-2 md:px-3 py-1 md:py-1.5 shadow-sm border border-orange-200/50">
              <Zap className="h-3 md:h-3.5 w-3 md:w-3.5 text-orange-500" />
              <span className="text-gray-800 text-xs md:text-sm font-semibold">{credits}</span>
              <span className="text-gray-400 text-[10px] md:text-xs">/{DAILY_CREDITS}</span>
            </div>
            <button
              onClick={() => navigate("/")}
              className="h-8 w-8 rounded-full bg-white hover:bg-red-50 border border-orange-200/50 shadow-sm flex items-center justify-center transition-colors group"
              title="Close Lumio AI"
            >
              <X className="h-4 w-4 text-gray-400 group-hover:text-red-500 transition-colors" />
            </button>
          </div>
        </div>

        {hasConversation ? (
          <>
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-3xl mx-auto px-4 md:px-6 py-6 space-y-6">
                {messages.map((msg) => (
                  <div key={msg.id} className={cn("flex gap-3 items-start", msg.role === "user" && "flex-row-reverse")}>
                    <div className={cn("h-8 w-8 rounded-full flex items-center justify-center shrink-0 mt-0.5", msg.role === "assistant" ? "bg-orange-100" : "bg-orange-500")}>
                      {msg.role === "assistant" ? <img src={lumioLogo} className="h-4 w-4" alt="" /> : <User className="h-4 w-4 text-white" />}
                    </div>
                    <div className="flex flex-col max-w-[80%]">
                      <div className={cn("rounded-2xl px-4 py-3 text-sm leading-relaxed", msg.role === "user" ? "bg-orange-500 text-white rounded-tr-sm" : "bg-white text-gray-700 border border-gray-100 shadow-sm rounded-tl-sm")}>
                        {msg.role === "assistant" ? <SimpleMarkdown content={msg.content} /> : msg.content}
                      </div>
                      {/* Render executable action cards below assistant messages */}
                      {msg.role === "assistant" && msg.actions && msg.actions.length > 0 && (
                        <div className="mt-2">
                          <AIActionGroup
                            actions={msg.actions}
                            onExecute={handleActionExecute}
                            onCancel={handleActionCancel}
                          />
                        </div>
                      )}
                      {/* Render generated art gallery */}
                      {msg.role === "assistant" && msg.images && msg.images.length > 0 && (
                        <div className="mt-2 bg-white/80 border border-gray-100 shadow-sm rounded-2xl p-3">
                          <AIArtGallery images={msg.images} />
                        </div>
                      )}
                      {/* Render inline metadata preview */}
                      {msg.role === "assistant" && msg.metadata && msg.metadata.length > 0 && (
                        <div className="mt-2 bg-white border border-gray-100 shadow-sm rounded-2xl p-3 space-y-2">
                          <div className="flex items-center gap-2 text-xs font-medium text-gray-500">
                            <span className="w-4 h-4 rounded bg-purple-100 flex items-center justify-center text-purple-600 text-[10px] font-bold">J</span>
                            Metadata Files ({msg.metadata.length})
                          </div>
                          <div className="grid gap-1.5 max-h-[200px] overflow-y-auto">
                            {msg.metadata.slice(0, 6).map((meta: Record<string, unknown>, idx: number) => (
                              <div key={idx} className="flex items-center gap-2 rounded-lg bg-gray-50 border border-gray-100 px-3 py-2 text-xs">
                                <span className="font-mono text-orange-500 font-bold min-w-[3ch]">{idx}</span>
                                <div className="truncate">
                                  <span className="text-gray-700 font-medium">{(meta.name as string) || `Token #${idx}`}</span>
                                  {(meta.attributes as any[])?.length > 0 && (
                                    <span className="text-gray-400 ml-1.5">&middot; {(meta.attributes as any[]).length} traits</span>
                                  )}
                                </div>
                              </div>
                            ))}
                            {msg.metadata.length > 6 && (
                              <div className="text-center text-[11px] text-gray-400 py-1">
                                +{msg.metadata.length - 6} more in folder below
                              </div>
                            )}
                          </div>
                          <p className="text-[10px] text-gray-400">Files added to collection folder below for download.</p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {isLoading && (
                  <div className="flex gap-3 items-start">
                    <div className="h-8 w-8 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
                      <img src={lumioLogo} className="h-4 w-4 animate-pulse" alt="" />
                    </div>
                    <div className="bg-white border border-gray-100 shadow-sm rounded-2xl rounded-tl-sm px-4 py-3">
                      <div className="flex gap-1.5 items-center">
                        {[0, 150, 300].map((d) => <span key={d} className="h-2 w-2 bg-orange-300 rounded-full animate-bounce" style={{ animationDelay: `${d}ms` }} />)}
                        <span className="text-xs text-gray-400 ml-2">Thinking...</span>
                      </div>
                    </div>
                  </div>
                )}
                {credits === 0 && !isLoading && (
                  <div className="mx-auto text-center p-4 bg-white rounded-2xl border border-orange-200/60 shadow-sm max-w-md">
                    <Zap className="h-5 w-5 text-orange-400 mx-auto mb-2" />
                    <p className="text-gray-800 font-semibold text-sm">No credits remaining</p>
                    <p className="text-gray-400 text-xs mt-1">Daily credits reset at midnight. Top up for unlimited access.</p>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>
            <div className="bg-orange-50/80 backdrop-blur-sm shrink-0">
              <div className="max-w-3xl mx-auto px-3 md:px-6 py-2 md:py-3">
                {/* Folder builder: shows when agent has accumulated images/metadata */}
                {mode === "agent" && (imageFolder.length > 0 || metadataFolder.length > 0) && (
                  <div className="mb-3">
                    <AIMetadataBuilder
                      metadata={metadataFolder}
                      images={imageFolder}
                      onClearFolder={() => { setImageFolder([]); setMetadataFolder([]); }}
                    />
                  </div>
                )}
                {renderInputBar(false)}
                <p className="text-gray-400 text-[10px] mt-1.5 md:mt-2 text-center hidden sm:block">Market Agent may make mistakes — always verify important actions on-chain.</p>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center px-4 pb-10">
            <div className="flex items-center gap-2 md:gap-2.5 mb-2">
              <img src={lumioLogo} className="h-6 w-6 md:h-7 md:w-7 animate-color-shimmer" alt="" />
              <span className="text-lg md:text-xl text-orange-400 font-medium">Hi {displayName}</span>
            </div>
            <h1 className="text-2xl md:text-4xl lg:text-[42px] font-semibold text-gray-800 mb-6 md:mb-10 text-center leading-tight">Where should we start?</h1>
            <div className="w-full max-w-2xl mb-4 md:mb-8 px-2 md:px-0">{renderInputBar(true)}</div>
            <div className="flex flex-wrap justify-center gap-2 md:gap-2.5 max-w-2xl px-2">
              {(QUICK_ACTIONS_BY_MODE[mode] || QUICK_ACTIONS_BY_MODE.support).map((action) => (
                <button
                  key={action.label}
                  onClick={() => sendMessage(action.prompt)}
                  disabled={isLoading || credits <= 0}
                  className="bg-white border border-orange-200/60 rounded-full px-3 md:px-4 py-2 md:py-2.5 text-xs md:text-sm text-gray-600 hover:bg-orange-50 hover:border-orange-300 hover:text-gray-800 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
    </>
  );
}
