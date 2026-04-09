/**
 * AIActionCard — Renders an executable action in the Lumio AI chat.
 * 
 * When the AI detects user intent (list NFT, buy, mint, etc.), it returns
 * structured action objects. This component renders them as interactive cards
 * with confirm/execute buttons that trigger wallet popups.
 */

import { useState } from 'react';
import {
  ShoppingCart, Tag, Gavel, Send, Coins, Rocket,
  ArrowRight, CheckCircle2, XCircle, Loader2, AlertTriangle,
  ExternalLink, Shield, Wallet, Eye, Search, BarChart3,
  Globe, ArrowUpDown, TrendingUp, FileSearch, Droplets, CircleDot
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AIAction, AIActionStatus, AIActionType } from '@/hooks/useAIActions';
import { useAccount } from 'wagmi';
import { monadChain } from '@/config/chains';

/* ═══════════ Action Icons ═══════════ */

const ACTION_ICONS: Partial<Record<AIActionType, React.ElementType>> = {
  list_nft: Tag,
  delist_nft: XCircle,
  buy_nft: ShoppingCart,
  make_offer: Coins,
  accept_offer: CheckCircle2,
  cancel_offer: XCircle,
  make_collection_offer: Coins,
  create_collection: Rocket,
  mint_nft: Rocket,
  transfer_nft: Send,
  create_auction: Gavel,
  place_bid: Gavel,
  create_token: Rocket,
  create_presale: Rocket,
  contribute_presale: Coins,
  navigate: ArrowRight,
  view_collection: Eye,
  view_nft: Eye,
  view_profile: Eye,
  search_collections: Search,
  check_floor_price: BarChart3,
  check_listings: BarChart3,
  check_balance: Wallet,
  show_gas_price: BarChart3,
  explain_fees: BarChart3,
  // DeepSearch
  deep_search_wallet: Globe,
  deep_search_transaction: FileSearch,
  deep_search_tokens: Wallet,
  check_token_price: TrendingUp,
  // DegenSwap
  swap_tokens: ArrowUpDown,
  add_liquidity: Droplets,
  remove_liquidity: Droplets,
  create_pool: CircleDot,
  place_limit_order: Tag,
  cancel_limit_order: XCircle,
};

const STATUS_CONFIG: Record<AIActionStatus, { color: string; label: string }> = {
  pending: { color: 'bg-orange-50 border-orange-200 text-orange-700', label: 'Ready' },
  confirming: { color: 'bg-yellow-50 border-yellow-200 text-yellow-700', label: 'Confirm in wallet' },
  executing: { color: 'bg-blue-50 border-blue-200 text-blue-700', label: 'Executing...' },
  success: { color: 'bg-green-50 border-green-200 text-green-700', label: 'Success' },
  error: { color: 'bg-red-50 border-red-200 text-red-700', label: 'Failed' },
  cancelled: { color: 'bg-gray-50 border-gray-200 text-gray-500', label: 'Cancelled' },
};

function TxExplorerLink({ txHash }: { txHash: string }) {
  const { chain } = useAccount();
  const explorerBase = chain?.id === monadChain.id ? 'https://explorer.monad.xyz' : 'https://explorer.gravity.xyz';
  return (
    <a
      href={`${explorerBase}/tx/${txHash}`}
      target="_blank"
      rel="noopener noreferrer"
      className="text-xs pl-9 mb-2 flex items-center gap-1 underline hover:opacity-80"
    >
      <ExternalLink className="h-3 w-3" />
      View on Explorer
    </a>
  );
}

interface AIActionCardProps {
  action: AIAction;
  onExecute: (action: AIAction) => void;
  onCancel: (actionId: string) => void;
}

export function AIActionCard({ action, onExecute, onCancel }: AIActionCardProps) {
  const [confirmed, setConfirmed] = useState(false);
  const Icon = ACTION_ICONS[action.type] || ArrowRight;
  const statusCfg = STATUS_CONFIG[action.status];
  const isWrite = action.requiresWallet;
  const isComplete = action.status === 'success' || action.status === 'error' || action.status === 'cancelled';
  const isActive = action.status === 'confirming' || action.status === 'executing';

  const handleExecute = () => {
    if (isWrite && !confirmed) {
      setConfirmed(true);
      return;
    }
    onExecute(action);
  };

  return (
    <div className={cn(
      "rounded-xl border p-3 my-2 transition-all duration-200",
      statusCfg.color,
      isActive && "ring-2 ring-offset-1",
      action.status === 'confirming' && "ring-yellow-300",
      action.status === 'executing' && "ring-blue-300",
    )}>
      {/* Header */}
      <div className="flex items-center gap-2 mb-1.5">
        <div className={cn(
          "h-7 w-7 rounded-lg flex items-center justify-center shrink-0",
          isWrite ? "bg-orange-100" : "bg-blue-100"
        )}>
          <Icon className={cn("h-3.5 w-3.5", isWrite ? "text-orange-600" : "text-blue-600")} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-sm truncate">{action.label}</span>
            {isWrite && (
              <Wallet className="h-3 w-3 text-orange-400 shrink-0" />
            )}
          </div>
        </div>
        <span className={cn(
          "text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0",
          action.status === 'success' && "bg-green-100 text-green-700",
          action.status === 'error' && "bg-red-100 text-red-700",
          action.status === 'executing' && "bg-blue-100 text-blue-700",
          action.status === 'confirming' && "bg-yellow-100 text-yellow-700",
          action.status === 'pending' && "bg-gray-100 text-gray-600",
          action.status === 'cancelled' && "bg-gray-100 text-gray-500",
        )}>
          {statusCfg.label}
        </span>
      </div>

      {/* Description */}
      {action.description && (
        <p className="text-xs opacity-80 mb-2 pl-9">{action.description}</p>
      )}

      {/* Cost estimate */}
      {action.estimatedCost && action.status === 'pending' && (
        <div className="text-xs opacity-70 pl-9 mb-2 flex items-center gap-1">
          <Coins className="h-3 w-3" />
          Estimated cost: {action.estimatedCost} G
        </div>
      )}

      {/* Result message */}
      {action.resultMessage && (
        <p className="text-xs pl-9 mb-2 font-medium">{action.resultMessage}</p>
      )}

      {/* Transaction hash */}
      {action.txHash && (
        <TxExplorerLink txHash={action.txHash} />
      )}

      {/* Error */}
      {action.error && (
        <p className="text-xs pl-9 mb-2 text-red-600">{action.error}</p>
      )}

      {/* Action buttons */}
      {!isComplete && (
        <div className="flex items-center gap-2 pl-9 mt-2">
          {/* Confirmation step for write actions */}
          {isWrite && confirmed && action.status === 'pending' && (
            <div className="flex items-center gap-1.5 w-full">
              <AlertTriangle className="h-3.5 w-3.5 text-yellow-600 shrink-0" />
              <span className="text-xs text-yellow-700 flex-1">This will open your wallet</span>
              <button
                onClick={() => { setConfirmed(false); }}
                className="text-xs px-2 py-1 rounded-lg bg-white/50 hover:bg-white/80 text-gray-600 transition-colors"
              >
                Back
              </button>
              <button
                onClick={() => onExecute(action)}
                className="text-xs px-3 py-1 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-medium transition-colors flex items-center gap-1"
              >
                <Shield className="h-3 w-3" />
                Confirm
              </button>
            </div>
          )}

          {/* Initial execute button */}
          {(!isWrite || !confirmed) && action.status === 'pending' && (
            <div className="flex items-center gap-2 w-full">
              <button
                onClick={handleExecute}
                className={cn(
                  "text-xs px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center gap-1.5",
                  isWrite
                    ? "bg-orange-500 hover:bg-orange-600 text-white"
                    : "bg-blue-500 hover:bg-blue-600 text-white"
                )}
              >
                {isWrite ? <Wallet className="h-3 w-3" /> : <ArrowRight className="h-3 w-3" />}
                {isWrite ? 'Execute' : 'Go'}
              </button>
              <button
                onClick={() => onCancel(action.id)}
                className="text-xs px-2 py-1.5 rounded-lg bg-white/50 hover:bg-white/80 text-gray-500 transition-colors"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Loading states */}
          {isActive && (
            <div className="flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span className="text-xs">
                {action.status === 'confirming' ? 'Waiting for wallet confirmation...' : 'Transaction processing...'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ═══════════ Action Group (multiple actions) ═══════════ */

interface AIActionGroupProps {
  actions: AIAction[];
  onExecute: (action: AIAction) => void;
  onCancel: (actionId: string) => void;
}

export function AIActionGroup({ actions, onExecute, onCancel }: AIActionGroupProps) {
  if (actions.length === 0) return null;

  return (
    <div className="space-y-1.5">
      {actions.length > 1 && (
        <div className="flex items-center gap-1.5 text-[10px] text-gray-400 uppercase tracking-wider pl-1">
          <Rocket className="h-3 w-3" />
          {actions.length} actions available
        </div>
      )}
      {actions.map(action => (
        <AIActionCard
          key={action.id}
          action={action}
          onExecute={onExecute}
          onCancel={onCancel}
        />
      ))}
    </div>
  );
}
