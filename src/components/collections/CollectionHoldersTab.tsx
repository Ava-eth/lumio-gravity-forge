/**
 * CollectionHoldersTab — Displays wallet holders for a collection
 */

import { useCollectionHolders } from '@/hooks/useCollectionHolders';
import { Loader2, Users, ExternalLink, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { cn } from '@/lib/utils';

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
  const { holders, isLoading, hasMore, loadMore } = useCollectionHolders(collectionAddress);

  if (isLoading && holders.length === 0) {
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
          <span className="font-semibold text-foreground">{holders.length}</span> unique holders
        </p>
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
            const displayName = holder.ensName || holder.contractName || shortenAddress(holder.address);

            return (
              <div
                key={holder.address}
                className={cn(
                  'grid grid-cols-[40px_1fr_100px_80px] gap-2 px-4 py-3 items-center text-sm transition-colors hover:bg-muted/30',
                  holder.isContract && 'opacity-70'
                )}
              >
                {/* Rank */}
                <span className="text-muted-foreground text-xs">{i + 1}</span>

                {/* Address */}
                <div className="flex items-center gap-2 min-w-0">
                  <div className="min-w-0 truncate">
                    <span className={cn('font-medium', holder.ensName && 'text-lumio-primary')}>
                      {displayName}
                    </span>
                    {holder.isContract && (
                      <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                        Contract
                      </span>
                    )}
                  </div>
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
            );
          })}
        </div>
      </div>

      {/* Load More */}
      {hasMore && (
        <div className="flex justify-center pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadMore}
            disabled={isLoading}
          >
            {isLoading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : null}
            Load More
          </Button>
        </div>
      )}
    </div>
  );
}
