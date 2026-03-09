/**
 * CollectionHoldersTab — Displays wallet holders for a collection
 * Fetches all NFTs from the API and aggregates by owner.
 */

import { useCollectionHolders } from '@/hooks/useCollectionHolders';
import { useAdminPrivileges } from '@/hooks/useAdminPrivileges';
import { Loader2, Users, ExternalLink, Copy, Check, Download } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

function shortenAddress(addr: string) {
  return addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : '';
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="text-muted-foreground hover:text-foreground transition-colors"
      title="Copy address"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

export function CollectionHoldersTab({ collectionAddress, totalSupply }: { collectionAddress: string; totalSupply: number }) {
  const { holders, isLoading, totalHolders } = useCollectionHolders(collectionAddress);
  const { isAdmin } = useAdminPrivileges();
  const [expanded, setExpanded] = useState<string | null>(null);

  const handleExportCSV = () => {
    // Flatten: one row per token per holder
    const rows = holders.flatMap(holder =>
      holder.tokens.map(t => ({
        wallet_address: holder.address,
        token_id: t.tokenId,
        token_uri: t.tokenUri,
      }))
    );

    const csvContent = [
      'wallet_address,token_id,token_uri',
      ...rows.map(r => `${r.wallet_address},${r.token_id},"${r.token_uri.replace(/"/g, '""')}"`)
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `holders-${collectionAddress.slice(0, 8)}-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        <span className="ml-2 text-muted-foreground">Loading holders...</span>
      </div>
    );
  }

  if (holders.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
        <p>No holder data available</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="flex items-center justify-between px-1">
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{totalHolders}</span> unique holders
        </p>
        {isAdmin && holders.length > 0 && (
          <Button variant="outline" size="sm" onClick={handleExportCSV}>
            <Download className="w-4 h-4 mr-2" />
            Export Holders CSV
          </Button>
        )}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-[40px_1fr_100px_80px] gap-2 px-4 py-2.5 bg-muted/30 text-xs font-medium text-muted-foreground uppercase tracking-wider border-b border-border">
          <span>#</span>
          <span>Wallet</span>
          <span className="text-right">NFTs Held</span>
          <span className="text-right">% Share</span>
        </div>

        {/* Rows */}
        <div className="divide-y divide-border/50">
          {holders.map((holder, i) => {
            const pct = totalSupply > 0 ? ((holder.value / totalSupply) * 100).toFixed(1) : '—';
            const isExpanded = expanded === holder.address;

            return (
              <div key={holder.address}>
                <div
                  className={cn(
                    'grid grid-cols-[40px_1fr_100px_80px] gap-2 px-4 py-3 items-center text-sm transition-colors hover:bg-muted/30 cursor-pointer'
                  )}
                  onClick={() => setExpanded(isExpanded ? null : holder.address)}
                >
                  {/* Rank */}
                  <span className="text-muted-foreground text-xs">{i + 1}</span>

                  {/* Address */}
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium truncate">{shortenAddress(holder.address)}</span>
                    <CopyButton text={holder.address} />
                    <a
                      href={`https://explorer.gravity.xyz/address/${holder.address}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  {/* Count */}
                  <span className="text-right font-medium tabular-nums">{holder.value}</span>

                  {/* Percentage */}
                  <span className="text-right text-muted-foreground tabular-nums">{pct}%</span>
                </div>

                {/* Expanded: show token IDs */}
                {isExpanded && holder.tokenIds.length > 0 && (
                  <div className="px-4 pb-3 pl-14">
                    <p className="text-xs text-muted-foreground mb-1.5">Token IDs held:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {holder.tokenIds.map((tid) => (
                        <span
                          key={tid}
                          className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground font-mono"
                        >
                          #{tid}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
