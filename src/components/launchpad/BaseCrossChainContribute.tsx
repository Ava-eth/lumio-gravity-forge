/**
 * BaseCrossChainContribute — Contribute to presale from Base network
 * User enters token amount to spend → gets a direct quote showing estimated G received
 */

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, ArrowRight, Check, AlertTriangle, Zap } from 'lucide-react';
import {
  useBaseCrossChainContribute,
  BASE_CONTRIBUTE_TOKENS,
  type BaseToken,
  type BaseCrossChainStep,
} from '@/hooks/useBaseCrossChainContribute';
import { useAccount, useBalance } from 'wagmi';
import { baseChain } from '@/config/chains';
import { formatUnits } from 'viem';
import gravityLogo from '@/assets/gravity-logo.png';
import baseLogo from '@/assets/base-logo.png';
import { formatDuration } from '@/services/bridgeApi';

interface Props {
  chainProjectId: number;
  minContribution: number;
  maxContribution: number | null;
  disabled?: boolean;
}

const STEP_LABELS: Record<BaseCrossChainStep, string> = {
  idle: '',
  quoting: 'Getting cross-chain quote...',
  approving: 'Approve token spend in wallet...',
  bridging: 'Sign bridge transaction in wallet...',
  waiting_bridge: 'Bridging to Gravity...',
  switching_chain: 'Switching to Gravity network...',
  contributing: 'Sign contribution in wallet...',
  done: 'Contribution successful!',
  error: 'Something went wrong',
};

const STEP_ORDER: BaseCrossChainStep[] = [
  'approving',
  'bridging',
  'waiting_bridge',
  'switching_chain',
  'contributing',
];

export default function BaseCrossChainContribute({
  chainProjectId,
  minContribution,
  maxContribution,
  disabled,
}: Props) {
  const { address, chainId } = useAccount();
  const [selectedToken, setSelectedToken] = useState<BaseToken>(BASE_CONTRIBUTE_TOKENS[0]);
  const [amount, setAmount] = useState('');
  const crossChain = useBaseCrossChainContribute();

  // Get user's balance of selected token on Base
  const { data: tokenBalance } = useBalance({
    address,
    token: selectedToken.address === '0x0000000000000000000000000000000000000000'
      ? undefined
      : selectedToken.address as `0x${string}`,
    chainId: baseChain.id,
  });

  const hasQuote = !!crossChain.quote;
  const isQuoting = crossChain.step === 'quoting';

  const handleGetQuote = async () => {
    if (!amount) return;
    await crossChain.fetchQuote(amount, selectedToken);
  };

  const handleExecute = async () => {
    if (!crossChain.quote) return;
    await crossChain.execute(chainProjectId, selectedToken, crossChain.quote);
  };

  const getTokenIcon = (token: BaseToken) => {
    if (token.symbol === 'G') {
      return <img src={gravityLogo} alt="G" className="w-5 h-5 rounded-full" />;
    }
    return token.icon ? (
      <img src={token.icon} alt={token.symbol} className="w-5 h-5 rounded-full" />
    ) : null;
  };

  const currentStepIndex = STEP_ORDER.indexOf(crossChain.step as any);

  return (
    <Card className="border-blue-500/30 bg-blue-500/5">
      <CardContent className="pt-5 space-y-4">
        {/* Header */}
        <div className="flex items-center gap-2">
          <img src={baseLogo} alt="Base" className="w-5 h-5 rounded-full" />
          <span className="font-semibold text-sm">Contribute from Base</span>
          <Badge variant="outline" className="text-xs border-blue-500/30 text-blue-400">
            <Zap className="w-3 h-3 mr-1" />
            Cross-Chain
          </Badge>
        </div>

        <p className="text-xs text-muted-foreground">
          Pay with any Base token — we bridge to Gravity and contribute automatically.
        </p>

        {/* Token Selector */}
        <div className="flex gap-2">
          {BASE_CONTRIBUTE_TOKENS.map((token) => (
            <Button
              key={token.symbol}
              variant={selectedToken.symbol === token.symbol ? 'default' : 'outline'}
              size="sm"
              className="flex-1"
              onClick={() => {
                setSelectedToken(token);
                setAmount('');
                crossChain.reset();
              }}
              disabled={crossChain.isActive}
            >
              {getTokenIcon(token)}
              <span className="ml-1">{token.symbol}</span>
            </Button>
          ))}
        </div>

        {/* Balance */}
        {tokenBalance && (
          <p className="text-xs text-muted-foreground">
            Balance: {parseFloat(formatUnits(tokenBalance.value, tokenBalance.decimals)).toFixed(
              selectedToken.decimals > 6 ? 6 : selectedToken.decimals
            )} {selectedToken.symbol}
          </p>
        )}

        {/* Amount Input — user enters token amount to spend */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Amount of {selectedToken.symbol} to spend</span>
            {tokenBalance && (
              <button
                className="text-primary hover:underline"
                onClick={() => {
                  const bal = formatUnits(tokenBalance.value, tokenBalance.decimals);
                  // For native ETH, leave some for gas
                  const max = selectedToken.address === '0x0000000000000000000000000000000000000000'
                    ? Math.max(0, parseFloat(bal) - 0.001).toString()
                    : bal;
                  setAmount(max);
                  crossChain.reset();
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
            onChange={(e) => {
              setAmount(e.target.value);
              crossChain.reset();
            }}
            disabled={crossChain.isActive}
          />
        </div>

        {/* Quote Info */}
        {hasQuote && !crossChain.isActive && (
          <div className="rounded-lg bg-muted/50 p-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">You pay</span>
              <span className="font-mono">
                {crossChain.quote!.fromAmount} {crossChain.quote!.fromSymbol}
              </span>
            </div>
            <div className="flex items-center justify-center text-muted-foreground">
              <ArrowRight className="w-3 h-3" />
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Estimated G contributed</span>
              <span className="font-mono text-green-400">~{crossChain.quote!.estimatedG} G</span>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Min. received (after slippage)</span>
              <span>{crossChain.quote!.minG} G</span>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Est. time</span>
              <span>{formatDuration(crossChain.quote!.executionDuration)}</span>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Gas</span>
              <span>${crossChain.quote!.gasCostUSD}</span>
            </div>
            {/* Contribution range reminder */}
            <div className="text-[10px] text-muted-foreground border-t border-muted pt-1.5">
              Presale range: {minContribution} G min / {maxContribution || '∞'} G max
            </div>
          </div>
        )}

        {/* Stepper Progress */}
        {crossChain.isActive && (
          <div className="space-y-2">
            {STEP_ORDER.map((s, i) => {
              const isCurrentStep = crossChain.step === s;
              const isPast = currentStepIndex > i;
              const isFuture = currentStepIndex < i;

              return (
                <div
                  key={s}
                  className={`flex items-center gap-2 text-xs transition-opacity ${
                    isFuture ? 'opacity-30' : ''
                  }`}
                >
                  {isPast ? (
                    <Check className="w-3.5 h-3.5 text-green-400 shrink-0" />
                  ) : isCurrentStep ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />
                  ) : (
                    <div className="w-3.5 h-3.5 rounded-full border border-muted-foreground/30 shrink-0" />
                  )}
                  <span className={isCurrentStep ? 'text-foreground font-medium' : 'text-muted-foreground'}>
                    {STEP_LABELS[s]}
                  </span>
                </div>
              );
            })}
            {crossChain.step === 'waiting_bridge' && crossChain.bridgeStatus && (
              <p className="text-xs text-muted-foreground pl-5.5">{crossChain.bridgeStatus}</p>
            )}
          </div>
        )}

        {/* Error */}
        {crossChain.error && (
          <div className="flex items-start gap-2 text-xs text-destructive bg-destructive/10 rounded-lg p-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{crossChain.error}</span>
          </div>
        )}

        {/* Success */}
        {crossChain.step === 'done' && (
          <div className="flex items-center gap-2 text-xs text-green-400 bg-green-500/10 rounded-lg p-2">
            <Check className="w-3.5 h-3.5" />
            <span>Cross-chain contribution successful!</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          {!hasQuote && !crossChain.isActive ? (
            <Button
              className="flex-1"
              onClick={handleGetQuote}
              disabled={!amount || parseFloat(amount) <= 0 || isQuoting || disabled}
            >
              {isQuoting ? (
                <Loader2 className="w-4 h-4 animate-spin mr-1" />
              ) : (
                <img src={baseLogo} alt="Base" className="w-4 h-4 rounded-full mr-1" />
              )}
              {isQuoting ? 'Getting quote...' : `Get Quote for ${selectedToken.symbol}`}
            </Button>
          ) : hasQuote && !crossChain.isActive && crossChain.step !== 'done' ? (
            <>
              <Button variant="outline" className="flex-1" onClick={crossChain.reset}>
                Cancel
              </Button>
              <Button className="flex-1" onClick={handleExecute} disabled={disabled}>
                <Zap className="w-4 h-4 mr-1" />
                Contribute via Base
              </Button>
            </>
          ) : crossChain.step === 'done' || crossChain.step === 'error' ? (
            <Button variant="outline" className="flex-1" onClick={crossChain.reset}>
              {crossChain.step === 'error' ? 'Try Again' : 'New Contribution'}
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
