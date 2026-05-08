/**
 * CrossChainContribute — masked cross-chain presale contribution.
 *
 * Picks the user's source chain automatically, lets them pick a token + amount,
 * shows a quote, and then runs the entire bridge flow under a single spiral
 * animation. No stepper, no exposed mechanics.
 */

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowRight, Check, AlertTriangle, Zap, Loader2 } from 'lucide-react';
import { useAccount, useBalance, useSwitchChain } from 'wagmi';
import { formatUnits } from 'viem';
import {
  useCrossChainContribute,
  getSourceTokens,
  type CCToken,
} from '@/hooks/useCrossChainContribute';
import { gravityChain, baseChain, monadChain } from '@/config/chains';
import { getChainMeta } from '@/lib/launchpadCurrency';
import SpiralLoader from './SpiralLoader';
import { formatDuration } from '@/services/bridgeApi';

interface Props {
  chainProjectId: number;
  destChainId: number;        // The project's chain (Gravity or Monad)
  minContribution: number;
  maxContribution: number | null;
  disabled?: boolean;
}

const SPIRAL_LABELS: Record<string, string> = {
  bridging: 'Bridging across chains…',
  finalizing: 'Finalizing your contribution…',
};

export default function CrossChainContribute({
  chainProjectId,
  destChainId,
  minContribution,
  maxContribution,
  disabled,
}: Props) {
  const { address, chainId: connectedChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();

  // Default source chain: pick one that's NOT the dest, prefer Base, then opposite of dest
  const defaultSourceChainId = useMemo(() => {
    if (connectedChainId && connectedChainId !== destChainId) return connectedChainId;
    if (destChainId !== baseChain.id) return baseChain.id;
    return gravityChain.id;
  }, [connectedChainId, destChainId]);

  const [sourceChainId, setSourceChainId] = useState<number>(defaultSourceChainId);
  const sourceTokens = useMemo(() => getSourceTokens(sourceChainId), [sourceChainId]);
  const [selectedToken, setSelectedToken] = useState<CCToken>(sourceTokens[0]);
  const [amount, setAmount] = useState('');

  const cc = useCrossChainContribute(destChainId);

  const sourceMeta = getChainMeta(sourceChainId);
  const destMeta = getChainMeta(destChainId);

  const { data: tokenBalance } = useBalance({
    address,
    token: selectedToken.address === '0x0000000000000000000000000000000000000000'
      ? undefined
      : (selectedToken.address as `0x${string}`),
    chainId: sourceChainId,
  });

  // Available source chains = supported chains minus the dest
  const availableSources = [gravityChain, baseChain, monadChain].filter((c) => c.id !== destChainId);

  const hasQuote = !!cc.quote;
  const isQuoting = cc.step === 'quoting';
  const showSpiral = cc.step === 'bridging' || cc.step === 'finalizing';

  const onSelectSourceChain = async (id: number) => {
    setSourceChainId(id);
    const tokens = getSourceTokens(id);
    setSelectedToken(tokens[0]);
    setAmount('');
    cc.reset();
    if (connectedChainId !== id && switchChainAsync) {
      try { await switchChainAsync({ chainId: id }); } catch { /* user can switch later */ }
    }
  };

  const handleGetQuote = async () => {
    if (!amount) return;
    await cc.fetchQuote(amount, selectedToken);
  };

  const handleExecute = async () => {
    if (!cc.quote) return;
    await cc.execute(chainProjectId, selectedToken, cc.quote);
  };

  return (
    <Card className="border-primary/30 bg-primary/5 overflow-hidden">
      <CardContent className="pt-5 space-y-4">
        {/* Header */}
        <div className="flex items-center gap-2 flex-wrap">
          <img src={sourceMeta.logo} alt={sourceMeta.name} className="w-5 h-5 rounded-full" />
          <ArrowRight className="w-3 h-3 text-muted-foreground" />
          <img src={destMeta.logo} alt={destMeta.name} className="w-5 h-5 rounded-full" />
          <span className="font-semibold text-sm">
            Contribute from {sourceMeta.name}
          </span>
          <Badge variant="outline" className="text-xs border-primary/30 text-primary ml-auto">
            <Zap className="w-3 h-3 mr-1" />
            Cross-Chain
          </Badge>
        </div>

        {!showSpiral && cc.step !== 'done' && (
          <p className="text-xs text-muted-foreground">
            Pay with any {sourceMeta.name} token — we route it to {destMeta.name} automatically.
          </p>
        )}

        {/* Source chain switcher */}
        {!cc.isActive && cc.step !== 'done' && availableSources.length > 1 && (
          <div className="flex gap-2">
            {availableSources.map((c) => {
              const meta = getChainMeta(c.id);
              const active = sourceChainId === c.id;
              return (
                <Button
                  key={c.id}
                  size="sm"
                  variant={active ? 'default' : 'outline'}
                  className="flex-1"
                  onClick={() => onSelectSourceChain(c.id)}
                  disabled={cc.isActive}
                >
                  <img src={meta.logo} alt={meta.name} className="w-4 h-4 rounded-full mr-1" />
                  {meta.name}
                </Button>
              );
            })}
          </div>
        )}

        {/* MAIN: spiral OR form */}
        {showSpiral ? (
          <div className="py-6 flex flex-col items-center gap-2">
            <SpiralLoader size={120} label={SPIRAL_LABELS[cc.step]} />
            <p className="text-[11px] text-muted-foreground/70 text-center max-w-[260px]">
              Sit tight — this can take a minute. Don't close this tab.
            </p>
          </div>
        ) : (
          <>
            {/* Token selector */}
            <div className="flex gap-2">
              {sourceTokens.map((t) => (
                <Button
                  key={t.symbol}
                  variant={selectedToken.symbol === t.symbol ? 'default' : 'outline'}
                  size="sm"
                  className="flex-1"
                  onClick={() => { setSelectedToken(t); setAmount(''); cc.reset(); }}
                  disabled={cc.isActive}
                >
                  {t.icon && <img src={t.icon} alt={t.symbol} className="w-4 h-4 rounded-full mr-1" />}
                  {t.symbol}
                </Button>
              ))}
            </div>

            {/* Balance */}
            {tokenBalance && (
              <p className="text-xs text-muted-foreground">
                Balance: {parseFloat(formatUnits(tokenBalance.value, tokenBalance.decimals)).toFixed(
                  selectedToken.decimals > 6 ? 6 : selectedToken.decimals,
                )} {selectedToken.symbol}
              </p>
            )}

            {/* Amount input */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Amount of {selectedToken.symbol} to spend</span>
                {tokenBalance && (
                  <button
                    className="text-primary hover:underline"
                    onClick={() => {
                      const bal = formatUnits(tokenBalance.value, tokenBalance.decimals);
                      const isNative = selectedToken.address === '0x0000000000000000000000000000000000000000';
                      const max = isNative
                        ? Math.max(0, parseFloat(bal) - 0.005).toString()
                        : bal;
                      setAmount(max);
                      cc.reset();
                    }}
                  >
                    Max
                  </button>
                )}
              </div>
              <Input
                type="number"
                placeholder={`Enter ${selectedToken.symbol} amount`}
                value={amount}
                onChange={(e) => { setAmount(e.target.value); cc.reset(); }}
                disabled={cc.isActive}
              />
            </div>

            {/* Quote */}
            {hasQuote && (
              <div className="rounded-lg bg-muted/50 p-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">You pay</span>
                  <span className="font-mono">{cc.quote!.fromAmount} {cc.quote!.fromSymbol}</span>
                </div>
                <div className="flex items-center justify-center text-muted-foreground">
                  <ArrowRight className="w-3 h-3" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Estimated {cc.quote!.destSymbol} contributed</span>
                  <span className="font-mono text-green-400">~{cc.quote!.estimatedDest} {cc.quote!.destSymbol}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Min. received</span>
                  <span>{cc.quote!.minDest} {cc.quote!.destSymbol}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Est. time</span>
                  <span>{formatDuration(cc.quote!.executionDuration)}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Gas</span>
                  <span>${cc.quote!.gasCostUSD}</span>
                </div>
                <div className="text-[10px] text-muted-foreground border-t border-muted pt-1.5">
                  Presale range: {minContribution} {destMeta.currency} min / {maxContribution || '∞'} {destMeta.currency} max
                </div>
              </div>
            )}
          </>
        )}

        {/* Error */}
        {cc.error && (
          <div className="flex items-start gap-2 text-xs text-destructive bg-destructive/10 rounded-lg p-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{cc.error}</span>
          </div>
        )}

        {/* Success */}
        {cc.step === 'done' && (
          <div className="flex items-center gap-2 text-xs text-green-400 bg-green-500/10 rounded-lg p-2">
            <Check className="w-3.5 h-3.5" />
            <span>Cross-chain contribution successful!</span>
          </div>
        )}

        {/* Actions */}
        {!showSpiral && (
          <div className="flex gap-2">
            {!hasQuote && cc.step !== 'done' ? (
              <Button
                className="flex-1"
                onClick={handleGetQuote}
                disabled={!amount || parseFloat(amount) <= 0 || isQuoting || disabled}
              >
                {isQuoting ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Zap className="w-4 h-4 mr-1" />}
                {isQuoting ? 'Getting quote…' : `Get Quote`}
              </Button>
            ) : hasQuote && cc.step !== 'done' ? (
              <>
                <Button variant="outline" className="flex-1" onClick={cc.reset}>Cancel</Button>
                <Button className="flex-1" onClick={handleExecute} disabled={disabled}>
                  <Zap className="w-4 h-4 mr-1" />
                  Contribute
                </Button>
              </>
            ) : cc.step === 'done' || cc.step === 'error' ? (
              <Button variant="outline" className="flex-1" onClick={cc.reset}>
                {cc.step === 'error' ? 'Try Again' : 'New Contribution'}
              </Button>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
