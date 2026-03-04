/**
 * TokenSelectorModal — Uniswap-style token picker
 *
 * Features:
 *   - Search by name, symbol, or address
 *   - Popular token quick-select chips
 *   - Auto-fetched tokens for current chain
 *   - Import custom token by address
 *   - Shows user balance for each token
 */

import { useState, useEffect, useRef } from 'react';
import { useAccount } from 'wagmi';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Search, Loader2, ExternalLink, AlertCircle } from 'lucide-react';
import { useTokenList, useTokenBalance } from '@/hooks/useTokenList';
import type { DiscoveredToken } from '@/services/tokenDiscovery';

interface TokenSelectorModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (token: DiscoveredToken) => void;
  /** Currently selected token (to grey out) */
  selectedToken?: DiscoveredToken | null;
  /** Excluded token address (other side of pair) */
  excludeAddress?: string | null;
  title?: string;
}

export function TokenSelectorModal({
  open,
  onClose,
  onSelect,
  selectedToken,
  excludeAddress,
  title = 'Select a token',
}: TokenSelectorModalProps) {
  const { address } = useAccount();
  const {
    filteredTokens,
    popularTokens,
    isLoading,
    isImporting,
    searchQuery,
    setSearchQuery,
    importToken,
    chainId,
  } = useTokenList();

  const [importError, setImportError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus search input when modal opens
  useEffect(() => {
    if (open) {
      setSearchQuery('');
      setImportError('');
      // Small delay for animation
      const t = setTimeout(() => inputRef.current?.focus(), 100);
      return () => clearTimeout(t);
    }
  }, [open, setSearchQuery]);

  // Handle paste address import
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setImportError('');

    // If user pastes a full address and no results, try importing
    if (value.startsWith('0x') && value.length === 42 && filteredTokens.length === 0) {
      handleImport(value);
    }
  };

  const handleImport = async (addr: string) => {
    setImportError('');
    const token = await importToken(addr);
    if (!token) {
      setImportError('Token not found on this chain');
    }
  };

  const handleSelect = (token: DiscoveredToken) => {
    onSelect(token);
    onClose();
  };

  // Filter out excluded token
  const displayTokens = filteredTokens.filter(
    t => !(excludeAddress && t.address.toLowerCase() === excludeAddress.toLowerCase())
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[420px] p-0 gap-0 overflow-hidden max-h-[85vh]">
        {/* Header */}
        <div className="p-4 pb-3 border-b border-border/50">
          <h3 className="text-lg font-semibold mb-3">{title}</h3>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              ref={inputRef}
              placeholder="Search name or paste address"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-9 bg-muted/30 border-border/50 h-10 text-sm"
            />
          </div>

          {/* Popular Chips */}
          {popularTokens.length > 0 && !searchQuery && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {popularTokens.map((t) => (
                <button
                  key={t.symbol}
                  className={cn(
                    'flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium transition-all',
                    'hover:bg-lumio-primary/10 hover:border-lumio-primary/30',
                    selectedToken?.address.toLowerCase() === t.address.toLowerCase()
                      ? 'bg-lumio-primary/10 border-lumio-primary/30 text-lumio-primary'
                      : 'bg-muted/30 border-border/50 text-foreground',
                    excludeAddress?.toLowerCase() === t.address.toLowerCase() && 'opacity-30 pointer-events-none'
                  )}
                  onClick={() => handleSelect(t)}
                  disabled={excludeAddress?.toLowerCase() === t.address.toLowerCase()}
                >
                  {t.logoURI && (
                    <img src={t.logoURI} alt="" className="h-4 w-4 rounded-full" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  )}
                  {t.symbol}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Token List */}
        <div className="overflow-y-auto max-h-[400px] min-h-[200px]">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="ml-2 text-sm text-muted-foreground">Loading tokens...</span>
            </div>
          ) : displayTokens.length === 0 ? (
            <div className="text-center py-12 px-4">
              {isImporting ? (
                <div className="flex items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  <span className="ml-2 text-sm text-muted-foreground">Looking up token...</span>
                </div>
              ) : importError ? (
                <div className="space-y-2">
                  <AlertCircle className="h-8 w-8 text-yellow-500 mx-auto" />
                  <p className="text-sm text-muted-foreground">{importError}</p>
                </div>
              ) : searchQuery.startsWith('0x') && searchQuery.length === 42 ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">Token not in default list</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleImport(searchQuery)}
                    disabled={isImporting}
                  >
                    {isImporting ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
                    Import by address
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No tokens found</p>
              )}
            </div>
          ) : (
            <div className="py-1">
              {displayTokens.map((token) => (
                <TokenRow
                  key={`${token.chainId}:${token.address}`}
                  token={token}
                  isSelected={selectedToken?.address.toLowerCase() === token.address.toLowerCase()}
                  userAddress={address}
                  onClick={() => handleSelect(token)}
                />
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Token Row ─────────────────────────────────────────────────────

function TokenRow({
  token,
  isSelected,
  userAddress,
  onClick,
}: {
  token: DiscoveredToken;
  isSelected: boolean;
  userAddress?: `0x${string}`;
  onClick: () => void;
}) {
  const { formatted } = useTokenBalance(token, userAddress);
  const hasBalance = Number(formatted) > 0;

  return (
    <button
      className={cn(
        'w-full flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50 transition-colors text-left',
        isSelected && 'bg-lumio-primary/5'
      )}
      onClick={onClick}
    >
      {/* Logo */}
      <div className="h-8 w-8 rounded-full bg-muted/50 flex items-center justify-center shrink-0 overflow-hidden">
        {token.logoURI ? (
          <img
            src={token.logoURI}
            alt={token.symbol}
            className="h-8 w-8 rounded-full"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
              (e.target as HTMLImageElement).parentElement!.innerHTML =
                `<span class="text-xs font-bold text-muted-foreground">${token.symbol.slice(0, 2)}</span>`;
            }}
          />
        ) : (
          <span className="text-xs font-bold text-muted-foreground">{token.symbol.slice(0, 2)}</span>
        )}
      </div>

      {/* Name + Symbol */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="font-medium text-sm">{token.symbol}</span>
          {token.verified && (
            <Badge variant="outline" className="h-4 text-[10px] px-1 border-green-500/30 text-green-500">
              Verified
            </Badge>
          )}
          {token.imported && (
            <Badge variant="outline" className="h-4 text-[10px] px-1 border-yellow-500/30 text-yellow-500">
              Imported
            </Badge>
          )}
        </div>
        <div className="text-xs text-muted-foreground truncate">{token.name}</div>
      </div>

      {/* Balance */}
      {userAddress && (
        <div className="text-right shrink-0">
          <span className={cn(
            'text-sm tabular-nums',
            hasBalance ? 'text-foreground' : 'text-muted-foreground/50'
          )}>
            {hasBalance ? Number(formatted).toFixed(4) : '0'}
          </span>
        </div>
      )}
    </button>
  );
}
