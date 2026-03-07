import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Users, Search, Shield, ShieldOff, AlertTriangle,
  ArrowUpDown, Loader2, Ban, CheckCircle2, Bot,
  Coins, MessageCircle, RefreshCw, Settings, Save,
  ExternalLink, Info, BookOpen, Plus, Pencil, Trash2,
  Eye, EyeOff, Link, FileText, X, Gift, Crown, Check
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface AIUser {
  wallet_address: string;
  lumi_balance: number;
  total_prompts: number;
  referral_count: number;
  referral_lumi: number;
  is_blacklisted: boolean;
  premium_api: boolean;
  branding_name: string | null;
  device_fingerprint: string | null;
  last_active: string | null;
  created_at: string | null;
}

interface SybilFlag {
  id: number;
  flagged_wallet: string;
  related_wallet: string;
  device_fingerprint: string;
  reason: string;
  flagged_at: string;
  resolved: boolean;
}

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

interface KBEntry {
  id: number;
  title: string;
  content: string;
  source_url: string | null;
  category: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const KB_CATEGORIES = ['article', 'announcement', 'update', 'tutorial', 'partnership', 'changelog'] as const;

const EMPTY_KB: Omit<KBEntry, 'id' | 'created_at' | 'updated_at'> = {
  title: '',
  content: '',
  source_url: null,
  category: 'article',
  is_active: true,
};

type SortField = 'lumi_balance' | 'total_prompts' | 'referral_count' | 'last_active';

export function AIUsersAdmin() {
  const [users, setUsers] = useState<AIUser[]>([]);
  const [sybilFlags, setSybilFlags] = useState<SybilFlag[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('lumi_balance');
  const [sortAsc, setSortAsc] = useState(false);
  const [tab, setTab] = useState<'users' | 'sybil' | 'gate' | 'knowledge'>('users');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Premium branding inline-edit state
  const [editingBrandingWallet, setEditingBrandingWallet] = useState<string | null>(null);
  const [editingBrandingValue, setEditingBrandingValue] = useState('');

  // Gate configuration state
  const [gateConfig, setGateConfig] = useState<GateConfig>(DEFAULT_GATE);
  const [gateSaving, setGateSaving] = useState(false);
  const [gateSaved, setGateSaved] = useState(false);

  // Knowledge Base state
  const [kbEntries, setKbEntries] = useState<KBEntry[]>([]);
  const [kbLoading, setKbLoading] = useState(false);
  const [kbForm, setKbForm] = useState<Omit<KBEntry, 'id' | 'created_at' | 'updated_at'>>(EMPTY_KB);
  const [kbEditId, setKbEditId] = useState<number | null>(null);
  const [kbSaving, setKbSaving] = useState(false);
  const [kbShowForm, setKbShowForm] = useState(false);
  const [kbSearch, setKbSearch] = useState('');

  // Gift credits state
  const [giftWallet, setGiftWallet] = useState<string | null>(null);
  const [giftAmount, setGiftAmount] = useState('');
  const [giftReason, setGiftReason] = useState('');

  const fetchGateConfig = async () => {
    try {
      const { data } = await (supabase as any)
        .from('app_settings')
        .select('value')
        .eq('key', 'ai_gate_collection')
        .maybeSingle();
      if (data?.value) {
        const parsed = JSON.parse(data.value) as GateConfig;
        // Pre-fill address from default if DB record has none
        if (!parsed.collection_address) parsed.collection_address = DEFAULT_GATE.collection_address;
        if (!parsed.collection_name) parsed.collection_name = DEFAULT_GATE.collection_name;
        setGateConfig(parsed);
      }
    } catch (e) {
      console.error('Failed to fetch gate config:', e);
    }
  };

  const saveGateConfig = async () => {
    setGateSaving(true);
    try {
      const { error } = await (supabase as any)
        .from('app_settings')
        .upsert({
          key: 'ai_gate_collection',
          value: JSON.stringify(gateConfig),
        }, { onConflict: 'key' })
        .select();
      if (!error) {
        setGateSaved(true);
        setTimeout(() => setGateSaved(false), 2000);
      } else {
        console.error('Failed to save gate config:', error);
      }
    } catch (e) {
      console.error('Failed to save gate config:', e);
    } finally {
      setGateSaving(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, flagsRes] = await Promise.all([
        (supabase as any).from('ai_user_stats').select('*').order('lumi_balance', { ascending: false }),
        (supabase as any).from('ai_sybil_flags').select('*').order('flagged_at', { ascending: false }),
      ]);
      if (usersRes.error) console.error('[AIAdmin] ai_user_stats fetch error:', usersRes.error.message, usersRes.error.details);
      if (flagsRes.error) console.error('[AIAdmin] ai_sybil_flags fetch error:', flagsRes.error.message, flagsRes.error.details);
      if (usersRes.data) setUsers(usersRes.data as AIUser[]);
      if (flagsRes.data) setSybilFlags(flagsRes.data as SybilFlag[]);
    } catch (e) {
      console.error('Failed to fetch AI users data:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchKBEntries = async () => {
    setKbLoading(true);
    try {
      const { data, error } = await (supabase as any)
        .from('ai_knowledge_base')
        .select('*')
        .order('created_at', { ascending: false });
      if (data) setKbEntries(data as unknown as KBEntry[]);
      if (error) console.error('Failed to fetch KB:', error);
    } catch (e) {
      console.error('Failed to fetch KB:', e);
    } finally {
      setKbLoading(false);
    }
  };

  const saveKBEntry = async () => {
    if (!kbForm.title.trim() || !kbForm.content.trim()) return;
    setKbSaving(true);
    try {
      if (kbEditId) {
        const { error } = await (supabase as any)
          .from('ai_knowledge_base')
          .update({
            title: kbForm.title.trim(),
            content: kbForm.content.trim(),
            source_url: kbForm.source_url?.trim() || null,
            category: kbForm.category,
            is_active: kbForm.is_active,
            updated_at: new Date().toISOString(),
          } as any)
          .eq('id', kbEditId)
          .select();
        if (error) throw error;
      } else {
        const { error } = await (supabase as any)
          .from('ai_knowledge_base')
          .insert({
            title: kbForm.title.trim(),
            content: kbForm.content.trim(),
            source_url: kbForm.source_url?.trim() || null,
            category: kbForm.category,
            is_active: kbForm.is_active,
          } as any)
          .select();
        if (error) throw error;
      }
      setKbForm(EMPTY_KB);
      setKbEditId(null);
      setKbShowForm(false);
      fetchKBEntries();
    } catch (e) {
      console.error('Failed to save KB entry:', e);
    } finally {
      setKbSaving(false);
    }
  };

  const deleteKBEntry = async (id: number) => {
    setActionLoading('kb_' + id);
    try {
      await (supabase as any).from('ai_knowledge_base').delete().eq('id', id);
      setKbEntries(prev => prev.filter(e => e.id !== id));
    } catch (e) {
      console.error('Failed to delete KB entry:', e);
    } finally {
      setActionLoading(null);
    }
  };

  const toggleKBActive = async (entry: KBEntry) => {
    setActionLoading('kb_toggle_' + entry.id);
    try {
      await (supabase as any)
        .from('ai_knowledge_base')
        .update({ is_active: !entry.is_active })
        .eq('id', entry.id)
        .select();
      setKbEntries(prev => prev.map(e => e.id === entry.id ? { ...e, is_active: !e.is_active } : e));
    } catch (e) {
      console.error('Failed to toggle KB entry:', e);
    } finally {
      setActionLoading(null);
    }
  };

  const startEditKB = (entry: KBEntry) => {
    setKbForm({
      title: entry.title,
      content: entry.content,
      source_url: entry.source_url,
      category: entry.category,
      is_active: entry.is_active,
    });
    setKbEditId(entry.id);
    setKbShowForm(true);
  };

  useEffect(() => { fetchData(); fetchGateConfig(); fetchKBEntries(); }, []);

  const toggleBlacklist = async (wallet: string, currentStatus: boolean) => {
    setActionLoading(wallet);
    try {
      await (supabase as any)
        .from('ai_user_stats')
        .update({ is_blacklisted: !currentStatus })
        .eq('wallet_address', wallet)
        .select();
      setUsers(prev => prev.map(u =>
        u.wallet_address === wallet ? { ...u, is_blacklisted: !currentStatus } : u
      ));
    } catch (e) {
      console.error('Failed to toggle blacklist:', e);
    } finally {
      setActionLoading(null);
    }
  };

  const togglePremiumApi = async (wallet: string, currentStatus: boolean) => {
    setActionLoading(wallet + '_premium');
    try {
      await (supabase as any)
        .from('ai_user_stats')
        .update({ premium_api: !currentStatus })
        .eq('wallet_address', wallet)
        .select();
      setUsers(prev => prev.map(u =>
        u.wallet_address === wallet ? { ...u, premium_api: !currentStatus } : u
      ));
    } catch (e) {
      console.error('Failed to toggle premium API:', e);
    } finally {
      setActionLoading(null);
    }
  };

  const saveBrandingName = async (wallet: string, name: string) => {
    setActionLoading(wallet + '_branding');
    try {
      await (supabase as any)
        .from('ai_user_stats')
        .update({ branding_name: name.trim() || null })
        .eq('wallet_address', wallet)
        .select();
      setUsers(prev => prev.map(u =>
        u.wallet_address === wallet ? { ...u, branding_name: name.trim() || null } : u
      ));
      setEditingBrandingWallet(null);
    } catch (e) {
      console.error('Failed to save branding name:', e);
    } finally {
      setActionLoading(null);
    }
  };

  const resetLumi = async (wallet: string) => {
    setActionLoading(wallet + '_reset');
    try {
      await (supabase as any)
        .from('ai_user_stats')
        .update({ lumi_balance: 0, referral_lumi: 0 })
        .eq('wallet_address', wallet)
        .select();
      setUsers(prev => prev.map(u =>
        u.wallet_address === wallet ? { ...u, lumi_balance: 0, referral_lumi: 0 } : u
      ));
    } catch (e) {
      console.error('Failed to reset LUMI:', e);
    } finally {
      setActionLoading(null);
    }
  };

  const giftLumiCredits = async () => {
    if (!giftWallet || !giftAmount || isNaN(Number(giftAmount)) || Number(giftAmount) <= 0) return;
    const amount = Number(giftAmount);
    setActionLoading(giftWallet + '_gift');
    try {
      const user = users.find(u => u.wallet_address === giftWallet);
      const currentBalance = user?.lumi_balance || 0;
      const newBalance = Math.round((currentBalance + amount) * 100) / 100;
      await (supabase as any)
        .from('ai_user_stats')
        .update({ lumi_balance: newBalance })
        .eq('wallet_address', giftWallet)
        .select();
      setUsers(prev => prev.map(u =>
        u.wallet_address === giftWallet ? { ...u, lumi_balance: newBalance } : u
      ));
      // Close dialog
      setGiftWallet(null);
      setGiftAmount('');
      setGiftReason('');
    } catch (e) {
      console.error('Failed to gift LUMI:', e);
    } finally {
      setActionLoading(null);
    }
  };

  const giftBulkCredits = async (walletAddress: string, amount: number) => {
    setActionLoading(walletAddress + '_gift');
    try {
      const user = users.find(u => u.wallet_address === walletAddress);
      const currentBalance = user?.lumi_balance || 0;
      const newBalance = Math.round((currentBalance + amount) * 100) / 100;
      await (supabase as any)
        .from('ai_user_stats')
        .update({ lumi_balance: newBalance })
        .eq('wallet_address', walletAddress)
        .select();
      setUsers(prev => prev.map(u =>
        u.wallet_address === walletAddress ? { ...u, lumi_balance: newBalance } : u
      ));
    } catch (e) {
      console.error('Failed to gift LUMI:', e);
    } finally {
      setActionLoading(null);
    }
  };

  const resolveSybilFlag = async (flagId: number) => {
    setActionLoading('flag_' + flagId);
    try {
      await (supabase as any)
        .from('ai_sybil_flags')
        .update({ resolved: true })
        .eq('id', flagId)
        .select();
      setSybilFlags(prev => prev.map(f =>
        f.id === flagId ? { ...f, resolved: true } : f
      ));
    } catch (e) {
      console.error('Failed to resolve flag:', e);
    } finally {
      setActionLoading(null);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const filtered = users
    .filter(u => !search || u.wallet_address.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      const aVal = a[sortField] ?? 0;
      const bVal = b[sortField] ?? 0;
      if (sortField === 'last_active') {
        const aTime = a.last_active ? new Date(a.last_active).getTime() : 0;
        const bTime = b.last_active ? new Date(b.last_active).getTime() : 0;
        return sortAsc ? aTime - bTime : bTime - aTime;
      }
      return sortAsc ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });

  const totalLumi = users.reduce((sum, u) => sum + (u.lumi_balance || 0), 0);
  const totalPrompts = users.reduce((sum, u) => sum + (u.total_prompts || 0), 0);
  const blacklistedCount = users.filter(u => u.is_blacklisted).length;
  const unresolvedFlags = sybilFlags.filter(f => !f.resolved).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold flex items-center gap-2">
            <Bot className="h-8 w-8" /> Lumio AI Users
          </h2>
          <p className="text-muted-foreground mt-1">
            Monitor AI usage, LUMI rewards, referrals, and sybil flags
          </p>
        </div>
        <Button variant="outline" onClick={fetchData} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} />
          Refresh
        </Button>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Users</p>
                <p className="text-2xl font-bold mt-1">{users.length}</p>
              </div>
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total LUMI Distributed</p>
                <p className="text-2xl font-bold mt-1">{totalLumi.toFixed(2)}</p>
              </div>
              <Coins className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Prompts</p>
                <p className="text-2xl font-bold mt-1">{totalPrompts.toLocaleString()}</p>
              </div>
              <MessageCircle className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Sybil Flags</p>
                <p className="text-2xl font-bold mt-1">
                  {unresolvedFlags > 0 ? (
                    <span className="text-red-500">{unresolvedFlags} unresolved</span>
                  ) : (
                    <span className="text-green-600">0</span>
                  )}
                </p>
              </div>
              <AlertTriangle className={cn("h-8 w-8", unresolvedFlags > 0 ? "text-red-400" : "text-muted-foreground")} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b pb-2">
        <Button
          variant={tab === 'users' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setTab('users')}
        >
          <Users className="h-4 w-4 mr-1.5" /> Users ({users.length})
        </Button>
        <Button
          variant={tab === 'sybil' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setTab('sybil')}
          className={unresolvedFlags > 0 ? 'text-red-600' : ''}
        >
          <AlertTriangle className="h-4 w-4 mr-1.5" /> Sybil Flags ({sybilFlags.length})
        </Button>
        <Button
          variant={tab === 'gate' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setTab('gate')}
        >
          <Settings className="h-4 w-4 mr-1.5" /> Gate Config
        </Button>
        <Button
          variant={tab === 'knowledge' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setTab('knowledge')}
        >
          <BookOpen className="h-4 w-4 mr-1.5" /> Knowledge ({kbEntries.filter(e => e.is_active).length})
        </Button>
      </div>

      {tab === 'users' && (
        <>
          {/* Search & sort */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by wallet address..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex gap-1.5 text-xs">
              {(['lumi_balance', 'total_prompts', 'referral_count', 'last_active'] as SortField[]).map(f => (
                <Button
                  key={f}
                  variant={sortField === f ? 'secondary' : 'ghost'}
                  size="sm"
                  className="text-xs h-8"
                  onClick={() => handleSort(f)}
                >
                  {f === 'lumi_balance' ? 'LUMI' : f === 'total_prompts' ? 'Prompts' : f === 'referral_count' ? 'Referrals' : 'Last Active'}
                  {sortField === f && <ArrowUpDown className="h-3 w-3 ml-1" />}
                </Button>
              ))}
            </div>
          </div>

          {/* Users table */}
          <div className="border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">Wallet</th>
                    <th className="text-right px-4 py-3 font-medium">LUMI Balance</th>
                    <th className="text-right px-4 py-3 font-medium">Prompts</th>
                    <th className="text-right px-4 py-3 font-medium">Referrals</th>
                    <th className="text-right px-4 py-3 font-medium">Ref LUMI</th>
                    <th className="text-center px-4 py-3 font-medium">Status</th>
                    <th className="text-center px-4 py-3 font-medium">Premium API</th>
                    <th className="text-right px-4 py-3 font-medium">Last Active</th>
                    <th className="text-right px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-8 text-muted-foreground">
                        {search ? 'No users match your search' : 'No AI users yet'}
                      </td>
                    </tr>
                  ) : filtered.map((user) => (
                    <tr key={user.wallet_address} className={cn("hover:bg-muted/30", user.is_blacklisted && "bg-red-50/50", user.premium_api && "bg-amber-50/30")}>
                      <td className="px-4 py-3">
                        <code className="text-xs font-mono">
                          {user.wallet_address.slice(0, 6)}...{user.wallet_address.slice(-4)}
                        </code>
                        {user.device_fingerprint && (
                          <span className="text-[10px] text-muted-foreground ml-1.5" title={user.device_fingerprint}>
                            ({user.device_fingerprint.slice(0, 8)})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">{user.lumi_balance.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right">{user.total_prompts}</td>
                      <td className="px-4 py-3 text-right">{user.referral_count}</td>
                      <td className="px-4 py-3 text-right">{user.referral_lumi.toFixed(2)}</td>
                      <td className="px-4 py-3 text-center">
                        {user.is_blacklisted ? (
                          <span className="inline-flex items-center gap-1 text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                            <Ban className="h-3 w-3" /> Blocked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="h-3 w-3" /> Active
                          </span>
                        )}
                      </td>
                      {/* Premium API column */}
                      <td className="px-4 py-3 text-center">
                        {user.premium_api ? (
                          <div className="flex flex-col items-center gap-1">
                            <span className="inline-flex items-center gap-1 text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full font-semibold">
                              <Crown className="h-3 w-3" /> Premium
                            </span>
                            {/* Branding name display / edit */}
                            {editingBrandingWallet === user.wallet_address ? (
                              <div className="flex items-center gap-1 mt-0.5">
                                <Input
                                  className="h-6 text-[10px] w-24 px-1.5"
                                  placeholder="Brand name"
                                  value={editingBrandingValue}
                                  onChange={e => setEditingBrandingValue(e.target.value)}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') saveBrandingName(user.wallet_address, editingBrandingValue);
                                    if (e.key === 'Escape') setEditingBrandingWallet(null);
                                  }}
                                  autoFocus
                                />
                                <button
                                  className="h-5 w-5 flex items-center justify-center rounded text-green-600 hover:bg-green-100"
                                  onClick={() => saveBrandingName(user.wallet_address, editingBrandingValue)}
                                  disabled={actionLoading === user.wallet_address + '_branding'}
                                >
                                  {actionLoading === user.wallet_address + '_branding' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                                </button>
                                <button
                                  className="h-5 w-5 flex items-center justify-center rounded text-gray-400 hover:bg-gray-100"
                                  onClick={() => setEditingBrandingWallet(null)}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                className="flex items-center gap-0.5 text-[10px] text-amber-500 hover:text-amber-700"
                                onClick={() => { setEditingBrandingWallet(user.wallet_address); setEditingBrandingValue(user.branding_name || ''); }}
                              >
                                <Pencil className="h-2.5 w-2.5" />
                                {user.branding_name ? <span className="font-mono">{user.branding_name}</span> : <span className="italic">set name</span>}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                        {user.last_active ? new Date(user.last_active).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            className={cn("h-7 text-xs", user.is_blacklisted ? "text-green-600 hover:text-green-700" : "text-red-600 hover:text-red-700")}
                            onClick={() => toggleBlacklist(user.wallet_address, user.is_blacklisted)}
                            disabled={actionLoading === user.wallet_address}
                          >
                            {actionLoading === user.wallet_address ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : user.is_blacklisted ? (
                              <><ShieldOff className="h-3 w-3 mr-1" /> Unblock</>
                            ) : (
                              <><Shield className="h-3 w-3 mr-1" /> Block</>
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs text-orange-600 hover:text-orange-700"
                            onClick={() => resetLumi(user.wallet_address)}
                            disabled={actionLoading === user.wallet_address + '_reset'}
                          >
                            {actionLoading === user.wallet_address + '_reset' ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              'Reset LUMI'
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs text-green-600 hover:text-green-700"
                            onClick={() => { setGiftWallet(user.wallet_address); setGiftAmount(''); setGiftReason(''); }}
                            disabled={actionLoading === user.wallet_address + '_gift'}
                          >
                            {actionLoading === user.wallet_address + '_gift' ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <><Gift className="h-3 w-3 mr-1" /> Gift</>
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className={cn(
                              "h-7 text-xs",
                              user.premium_api
                                ? "text-amber-600 hover:text-amber-700"
                                : "text-muted-foreground hover:text-amber-600"
                            )}
                            onClick={() => togglePremiumApi(user.wallet_address, user.premium_api)}
                            disabled={actionLoading === user.wallet_address + '_premium'}
                            title={user.premium_api ? 'Revoke Premium API' : 'Grant Premium API (branding override)'}
                          >
                            {actionLoading === user.wallet_address + '_premium' ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Crown className={cn("h-3 w-3", user.premium_api && "fill-amber-500")} />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Blacklisted summary */}
          {blacklistedCount > 0 && (
            <Card className="border-red-200 bg-red-50/30">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-red-700">
                  <Ban className="h-4 w-4" />
                  <span className="text-sm font-medium">{blacklistedCount} wallet{blacklistedCount > 1 ? 's' : ''} currently blacklisted</span>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {tab === 'sybil' && (
        <div className="space-y-3">
          {sybilFlags.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <CheckCircle2 className="h-10 w-10 text-green-400 mx-auto mb-3" />
                <p className="text-lg font-semibold">No Sybil Flags</p>
                <p className="text-muted-foreground text-sm mt-1">All referrals look clean. No suspicious activity detected.</p>
              </CardContent>
            </Card>
          ) : sybilFlags.map((flag) => (
            <Card key={flag.id} className={cn("border", flag.resolved ? "border-green-200 bg-green-50/20" : "border-red-200 bg-red-50/20")}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className={cn("h-4 w-4", flag.resolved ? "text-green-500" : "text-red-500")} />
                      <span className="font-semibold text-sm">
                        {flag.reason === 'same_device_multiple_referrals' ? 'Same Device Multiple Referrals' : flag.reason}
                      </span>
                      {flag.resolved && <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded">Resolved</span>}
                    </div>
                    <div className="text-xs text-muted-foreground space-y-0.5">
                      <p>Flagged: <code className="font-mono">{flag.flagged_wallet.slice(0, 10)}...{flag.flagged_wallet.slice(-4)}</code></p>
                      <p>Related: <code className="font-mono">{flag.related_wallet.slice(0, 10)}...{flag.related_wallet.slice(-4)}</code></p>
                      <p>Device: <code className="font-mono">{flag.device_fingerprint}</code></p>
                      <p>Time: {new Date(flag.flagged_at).toLocaleString()}</p>
                    </div>
                  </div>
                  {!flag.resolved && (
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs h-7"
                        onClick={() => resolveSybilFlag(flag.id)}
                        disabled={actionLoading === 'flag_' + flag.id}
                      >
                        {actionLoading === 'flag_' + flag.id ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Mark Resolved'}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="text-xs h-7"
                        onClick={() => toggleBlacklist(flag.flagged_wallet, false)}
                        disabled={actionLoading === flag.flagged_wallet}
                      >
                        {actionLoading === flag.flagged_wallet ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Blacklist'}
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === 'gate' && (
        <div className="space-y-6 max-w-2xl">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Shield className="h-5 w-5" /> NFT Gate Configuration
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Control which NFT collection is required to access Lumio AI. Users must hold at least 1 NFT from the specified collection.
              </p>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Gate Enabled Toggle */}
              <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/30">
                <div>
                  <p className="font-medium text-sm">Enable NFT Gate</p>
                  <p className="text-xs text-muted-foreground mt-0.5">When disabled, all connected wallets can access AI</p>
                </div>
                <button
                  onClick={() => setGateConfig(prev => ({ ...prev, gate_enabled: !prev.gate_enabled }))}
                  className={cn(
                    "relative w-11 h-6 rounded-full transition-colors",
                    gateConfig.gate_enabled ? "bg-orange-500" : "bg-gray-300"
                  )}
                >
                  <span className={cn(
                    "absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
                    gateConfig.gate_enabled && "translate-x-5"
                  )} />
                </button>
              </div>

              <>
                  {/* Collection Address */}
                  <div>
                    <label className="text-sm font-medium mb-1.5 block">Collection Contract Address</label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="0x..."
                        value={gateConfig.collection_address}
                        onChange={(e) => setGateConfig(prev => ({ ...prev, collection_address: e.target.value.trim() }))}
                        className="font-mono text-sm"
                      />
                      {gateConfig.collection_address && gateConfig.collection_address.startsWith('0x') && (
                        <Button
                          variant="outline"
                          size="sm"
                          asChild
                          className="shrink-0"
                        >
                          <a
                            href={`https://explorer.gravity.xyz/address/${gateConfig.collection_address}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </Button>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1">ERC-721 contract address on Gravity chain (1625)</p>
                  </div>

                  {/* Collection Name */}
                  <div>
                    <label className="text-sm font-medium mb-1.5 block">Collection Name (Display)</label>
                    <Input
                      placeholder="e.g., Lumio Genesis NFT"
                      value={gateConfig.collection_name}
                      onChange={(e) => setGateConfig(prev => ({ ...prev, collection_name: e.target.value }))}
                    />
                    <p className="text-[11px] text-muted-foreground mt-1">Shown to users who don't hold the NFT</p>
                  </div>

                  {/* Gate Scopes */}
                  <div>
                    <p className="text-sm font-medium mb-3">Gate Scope</p>
                    <div className="space-y-3">
                      <label className="flex items-center gap-3 cursor-pointer p-3 rounded-lg border hover:bg-muted/30 transition-colors">
                        <input
                          type="checkbox"
                          checked={gateConfig.gate_chat}
                          onChange={(e) => setGateConfig(prev => ({ ...prev, gate_chat: e.target.checked }))}
                          className="h-4 w-4 rounded border-gray-300 text-orange-500 focus:ring-orange-500"
                        />
                        <div>
                          <p className="font-medium text-sm">Gate Chat Access</p>
                          <p className="text-xs text-muted-foreground">Users must hold the NFT to send any chat prompts</p>
                        </div>
                      </label>
                      <label className="flex items-center gap-3 cursor-pointer p-3 rounded-lg border hover:bg-muted/30 transition-colors">
                        <input
                          type="checkbox"
                          checked={gateConfig.gate_api}
                          onChange={(e) => setGateConfig(prev => ({ ...prev, gate_api: e.target.checked }))}
                          className="h-4 w-4 rounded border-gray-300 text-orange-500 focus:ring-orange-500"
                        />
                        <div>
                          <p className="font-medium text-sm">Gate API Key Generation</p>
                          <p className="text-xs text-muted-foreground">Users must hold the NFT to generate developer API keys</p>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Info */}
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-50 border border-blue-100">
                    <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                    <div className="text-xs text-blue-700">
                      <p className="font-medium">How it works</p>
                      <p className="mt-0.5">The system checks <code className="bg-blue-100 px-1 rounded">balanceOf(wallet)</code> on the collection contract. If the wallet holds &ge;1 NFT, access is granted. The check runs client-side via the connected wallet's RPC.</p>
                    </div>
                  </div>
                </>

              {/* Save Button */}
              <Button
                onClick={saveGateConfig}
                disabled={gateSaving}
                className="w-full"
              >
                {gateSaving ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Saving...</>
                ) : gateSaved ? (
                  <><CheckCircle2 className="h-4 w-4 mr-2" /> Saved!</>
                ) : (
                  <><Save className="h-4 w-4 mr-2" /> Save Gate Configuration</>
                )}
              </Button>

              {/* Current Config Summary */}
              {gateConfig.gate_enabled && gateConfig.collection_address && (
                <Card className="border-orange-200 bg-orange-50/30">
                  <CardContent className="p-4">
                    <p className="text-xs font-medium text-orange-700 mb-1.5">Active Gate</p>
                    <p className="text-sm font-mono text-orange-800 break-all">{gateConfig.collection_address}</p>
                    {gateConfig.collection_name && (
                      <p className="text-xs text-orange-600 mt-1">{gateConfig.collection_name}</p>
                    )}
                    <div className="flex gap-3 mt-2 text-[11px]">
                      <span className={cn("px-1.5 py-0.5 rounded", gateConfig.gate_chat ? "bg-orange-200 text-orange-800" : "bg-gray-200 text-gray-500")}>
                        Chat: {gateConfig.gate_chat ? 'Gated' : 'Open'}
                      </span>
                      <span className={cn("px-1.5 py-0.5 rounded", gateConfig.gate_api ? "bg-orange-200 text-orange-800" : "bg-gray-200 text-gray-500")}>
                        API: {gateConfig.gate_api ? 'Gated' : 'Open'}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'knowledge' && (
        <div className="space-y-4">
          {/* Header row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search knowledge base..."
                  value={kbSearch}
                  onChange={(e) => setKbSearch(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {kbEntries.filter(e => e.is_active).length} active / {kbEntries.length} total
              </span>
            </div>
            <Button
              size="sm"
              onClick={() => { setKbForm(EMPTY_KB); setKbEditId(null); setKbShowForm(true); }}
            >
              <Plus className="h-4 w-4 mr-1.5" /> Add Entry
            </Button>
          </div>

          {/* Info banner */}
          <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-50 border border-blue-100">
            <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
            <div className="text-xs text-blue-700">
              <p className="font-medium">How the Knowledge Base works</p>
              <p className="mt-0.5">Active entries are injected into Lumio AI's context at runtime. Paste Medium articles, announcements, or partnership news — the AI will reference them immediately. Keep entries concise (key points, not full articles) for best results.</p>
            </div>
          </div>

          {/* Add / Edit form */}
          {kbShowForm && (
            <Card className="border-orange-200">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    {kbEditId ? 'Edit Entry' : 'New Knowledge Entry'}
                  </CardTitle>
                  <button
                    onClick={() => { setKbShowForm(false); setKbEditId(null); setKbForm(EMPTY_KB); }}
                    className="h-7 w-7 rounded-full hover:bg-muted flex items-center justify-center"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium mb-1.5 block">Title *</label>
                    <Input
                      placeholder="e.g., Lumio Partners with Gravity Chain"
                      value={kbForm.title}
                      onChange={(e) => setKbForm(prev => ({ ...prev, title: e.target.value }))}
                    />
                  </div>
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <label className="text-sm font-medium mb-1.5 block">Category</label>
                      <select
                        value={kbForm.category}
                        onChange={(e) => setKbForm(prev => ({ ...prev, category: e.target.value }))}
                        className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                      >
                        {KB_CATEGORIES.map(c => (
                          <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex-1">
                      <label className="text-sm font-medium mb-1.5 block">Source URL</label>
                      <Input
                        placeholder="https://medium.com/@lumiomarkets/..."
                        value={kbForm.source_url || ''}
                        onChange={(e) => setKbForm(prev => ({ ...prev, source_url: e.target.value || null }))}
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1.5 block">
                    Content * <span className="font-normal text-xs text-muted-foreground ml-1">({kbForm.content.length} chars — aim for key points, 500-2000 chars)</span>
                  </label>
                  <textarea
                    rows={8}
                    placeholder={"Paste the key points from the article here. The AI will use this to answer questions.\n\nExample:\n- Lumio Marketplace launched V2 with collection offers\n- New Factory V3 supports multi-phase minting (OG, WL, Public)\n- 10% platform fee on all presale contributions"}
                    value={kbForm.content}
                    onChange={(e) => setKbForm(prev => ({ ...prev, content: e.target.value }))}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[160px] resize-y focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={kbForm.is_active}
                      onChange={(e) => setKbForm(prev => ({ ...prev, is_active: e.target.checked }))}
                      className="h-4 w-4 rounded border-gray-300 text-orange-500 focus:ring-orange-500"
                    />
                    Active (included in AI context)
                  </label>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => { setKbShowForm(false); setKbEditId(null); setKbForm(EMPTY_KB); }}>
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={saveKBEntry}
                      disabled={kbSaving || !kbForm.title.trim() || !kbForm.content.trim()}
                    >
                      {kbSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Save className="h-4 w-4 mr-1.5" />}
                      {kbEditId ? 'Update Entry' : 'Save Entry'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Knowledge entries list */}
          {kbLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : kbEntries.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <BookOpen className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-lg font-semibold">No Knowledge Entries</p>
                <p className="text-muted-foreground text-sm mt-1">Add Medium articles, announcements, or other content for the AI to reference.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {kbEntries
                .filter(e => !kbSearch || e.title.toLowerCase().includes(kbSearch.toLowerCase()) || e.content.toLowerCase().includes(kbSearch.toLowerCase()) || e.category.toLowerCase().includes(kbSearch.toLowerCase()))
                .map((entry) => (
                <Card key={entry.id} className={cn("border", !entry.is_active && "opacity-50 border-dashed")}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-semibold text-sm truncate">{entry.title}</h4>
                          <span className={cn(
                            "text-[10px] px-1.5 py-0.5 rounded-full font-medium",
                            entry.category === 'announcement' ? 'bg-purple-100 text-purple-700' :
                            entry.category === 'update' ? 'bg-blue-100 text-blue-700' :
                            entry.category === 'partnership' ? 'bg-green-100 text-green-700' :
                            entry.category === 'tutorial' ? 'bg-yellow-100 text-yellow-700' :
                            entry.category === 'changelog' ? 'bg-gray-100 text-gray-700' :
                            'bg-orange-100 text-orange-700'
                          )}>
                            {entry.category}
                          </span>
                          {!entry.is_active && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500">Inactive</span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">{entry.content}</p>
                        <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
                          <span>{new Date(entry.created_at).toLocaleDateString()}</span>
                          <span>{entry.content.length} chars</span>
                          {entry.source_url && (
                            <a
                              href={entry.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-blue-500 hover:text-blue-600"
                            >
                              <Link className="h-3 w-3" /> Source
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0"
                          onClick={() => toggleKBActive(entry)}
                          disabled={actionLoading === 'kb_toggle_' + entry.id}
                          title={entry.is_active ? 'Deactivate' : 'Activate'}
                        >
                          {actionLoading === 'kb_toggle_' + entry.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : entry.is_active ? (
                            <Eye className="h-3.5 w-3.5 text-green-500" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-gray-400" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0"
                          onClick={() => startEditKB(entry)}
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-red-500 hover:text-red-600"
                          onClick={() => deleteKBEntry(entry.id)}
                          disabled={actionLoading === 'kb_' + entry.id}
                          title="Delete"
                        >
                          {actionLoading === 'kb_' + entry.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Gift LUMI Credits Dialog */}
      {giftWallet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setGiftWallet(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-green-100 flex items-center justify-center">
                  <Gift className="h-4 w-4 text-green-600" />
                </div>
                <h3 className="text-lg font-bold text-gray-800">Gift LUMI Credits</h3>
              </div>
              <button onClick={() => setGiftWallet(null)} className="h-7 w-7 rounded-full hover:bg-gray-100 flex items-center justify-center">
                <X className="h-4 w-4 text-gray-400" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-500 font-medium mb-1 block">Recipient</label>
                <code className="text-xs font-mono bg-gray-50 px-3 py-2 rounded-lg block text-gray-700">
                  {giftWallet}
                </code>
                <p className="text-[11px] text-gray-400 mt-1">
                  Current balance: {users.find(u => u.wallet_address === giftWallet)?.lumi_balance.toFixed(2) || '0.00'} LUMI
                </p>
              </div>
              <div>
                <label className="text-xs text-gray-500 font-medium mb-1 block">Amount (LUMI)</label>
                <Input
                  type="number"
                  placeholder="e.g. 100"
                  value={giftAmount}
                  onChange={e => setGiftAmount(e.target.value)}
                  min="0.01"
                  step="0.01"
                  className="h-10"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 font-medium mb-1 block">Reason (optional)</label>
                <Input
                  placeholder="e.g. Bug bounty reward, community prize..."
                  value={giftReason}
                  onChange={e => setGiftReason(e.target.value)}
                  className="h-10"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <div className="flex gap-1.5">
                  {[10, 50, 100, 500].map(amt => (
                    <button
                      key={amt}
                      onClick={() => setGiftAmount(String(amt))}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors",
                        giftAmount === String(amt)
                          ? "bg-green-50 border-green-300 text-green-700"
                          : "border-gray-200 text-gray-500 hover:border-green-200 hover:text-green-600"
                      )}
                    >
                      {amt}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2 pt-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setGiftWallet(null)}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                  onClick={giftLumiCredits}
                  disabled={!giftAmount || isNaN(Number(giftAmount)) || Number(giftAmount) <= 0 || actionLoading === giftWallet + '_gift'}
                >
                  {actionLoading === giftWallet + '_gift' ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Coins className="h-4 w-4 mr-2" />
                  )}
                  Gift {giftAmount ? `${giftAmount} LUMI` : 'Credits'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
