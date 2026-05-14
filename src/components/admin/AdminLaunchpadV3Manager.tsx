import { useState } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt, useChainId, useSwitchChain } from 'wagmi';
import { parseEther, formatEther, isAddress, type Address } from 'viem';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, PauseCircle, PlayCircle, CheckCircle2, XCircle, Wallet } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useLaunchpadFactory } from '@/hooks/useLaunchpadFactory';
import { gravityChain, monadChain } from '@/config/chains';
import { getLaunchpadConfigForChain } from '@/config/contracts';
import { LAUNCHPAD_FACTORY_ABI } from '@/hooks/useLaunchpadFactory';

function ChainPanel({ chainId, currency }: { chainId: number; currency: string }) {
  const { legacyAddress } = useLaunchpadFactory();
  const { address: account } = useAccount();
  const { toast } = useToast();
  const activeChainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const cfg = getLaunchpadConfigForChain(chainId);
  const contract = { address: cfg.address as `0x${string}`, abi: LAUNCHPAD_FACTORY_ABI, chainId } as const;
  const wrongChain = activeChainId !== chainId;

  // Reads
  const { data: owner } = useReadContract({ ...contract, functionName: 'owner' });
  const { data: treasury, refetch: rT } = useReadContract({ ...contract, functionName: 'treasury' });
  const { data: deploymentFee, refetch: rD } = useReadContract({ ...contract, functionName: 'deploymentFee' });
  const { data: launchFee, refetch: rL } = useReadContract({ ...contract, functionName: 'launchFee' });
  const { data: platformFeePct, refetch: rP } = useReadContract({ ...contract, functionName: 'platformFeePercent' });
  const { data: paused, refetch: rPa } = useReadContract({ ...contract, functionName: 'paused' });
  const { data: quickSwap, refetch: rQ } = useReadContract({ ...contract, functionName: 'quickSwap' });
  const { data: minDur, refetch: rMin } = useReadContract({ ...contract, functionName: 'minPresaleDuration' });
  const { data: maxDur, refetch: rMax } = useReadContract({ ...contract, functionName: 'maxPresaleDuration' });
  const { data: projectCount } = useReadContract({ ...contract, functionName: 'projectCount' });
  const { data: escrowsData, refetch: rE } = useReadContract({
    ...contract,
    functionName: 'getEscrowsPaginated',
    args: [BigInt(0), BigInt(500)],
  });

  const { writeContractAsync, isPending } = useWriteContract();
  const [hash, setHash] = useState<`0x${string}` | undefined>();
  const { isLoading: isConfirming } = useWaitForTransactionReceipt({ hash });
  const busy = isPending || isConfirming;

  const tx = async (fn: string, args: any[], msg: string) => {
    try {
      if (wrongChain) {
        await switchChainAsync({ chainId });
      }
      const h = await writeContractAsync({ ...contract, functionName: fn, args } as unknown as Parameters<typeof writeContractAsync>[0]);
      setHash(h);
      toast({ title: msg, description: `Tx: ${h.slice(0, 10)}...` });
      setTimeout(() => { rT(); rD(); rL(); rP(); rPa(); rQ(); rMin(); rMax(); rE(); }, 5000);
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Transaction failed', description: e?.shortMessage || e?.message });
    }
  };

  const isOwner = account && owner && (owner as string).toLowerCase() === account.toLowerCase();

  // Forms
  const [newDeployFee, setNewDeployFee] = useState('');
  const [newLaunchFee, setNewLaunchFee] = useState('');
  const [newPctFee, setNewPctFee] = useState('');
  const [newTreasury, setNewTreasury] = useState('');
  const [newQuickSwap, setNewQuickSwap] = useState('');
  const [newMin, setNewMin] = useState('');
  const [newMax, setNewMax] = useState('');
  const [tierUser, setTierUser] = useState('');
  const [tierVal, setTierVal] = useState('0');
  const [blkUser, setBlkUser] = useState('');
  const [blkOn, setBlkOn] = useState(true);
  const [verifyId, setVerifyId] = useState('');
  const [rejectId, setRejectId] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  const escrows = escrowsData as unknown as [bigint[], `0x${string}`[], bigint[], bigint[]] | undefined;

  return (
    <div className="space-y-6">
      {wrongChain && (
        <div className="p-3 rounded-md border border-yellow-500/30 bg-yellow-500/10 text-sm flex items-center justify-between gap-3">
          <span className="text-yellow-600 dark:text-yellow-400">
            Wallet is on chain {activeChainId}. Switch to {chainId === monadChain.id ? 'Monad' : 'Gravity'} ({chainId}) to send transactions.
          </span>
          <Button size="sm" variant="outline" onClick={() => switchChainAsync({ chainId }).catch(() => {})}>
            Switch network
          </Button>
        </div>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Launchpad V3 — {chainId === monadChain.id ? 'Monad' : 'Gravity'}</CardTitle>
          <CardDescription>
            Contract: <code className="text-xs">{cfg.address}</code><br/>
            Owner: <code className="text-xs">{owner as string}</code> {isOwner && <Badge>You</Badge>}<br/>
            Status: {paused ? <Badge variant="destructive">PAUSED</Badge> : <Badge>ACTIVE</Badge>}
            {' · '}Projects: {projectCount ? Number(projectCount) : 0}
            {' · '}Treasury: <code className="text-xs">{treasury as string}</code>
            {' · '}QuickSwap: <code className="text-xs">{(quickSwap as string) || '—'}</code><br/>
            Deployment fee: {deploymentFee ? formatEther(deploymentFee as bigint) : '0'} {currency}
            {' · '}Launch fee: {launchFee ? formatEther(launchFee as bigint) : '0'} {currency}
            {' · '}Platform %: {platformFeePct ? Number(platformFeePct) : 0}%
            {' · '}Duration: {minDur ? Number(minDur)/3600 : 0}h–{maxDur ? Number(maxDur)/86400 : 0}d
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2 flex-wrap">
          <Button disabled={busy || !!paused} variant="outline" onClick={() => tx('pause', [], 'Paused')}>
            <PauseCircle className="w-4 h-4 mr-2"/>Pause
          </Button>
          <Button disabled={busy || !paused} variant="outline" onClick={() => tx('unpause', [], 'Unpaused')}>
            <PlayCircle className="w-4 h-4 mr-2"/>Unpause
          </Button>
          <Button disabled={busy} variant="default" onClick={() => tx('withdrawTreasury', [], 'Treasury withdrawn')}>
            <Wallet className="w-4 h-4 mr-2"/>Withdraw Treasury
          </Button>
        </CardContent>
      </Card>

      {/* Legacy Launchpad (Gravity) — only show when gravity and legacy configured */}
      {chainId === gravityChain.id && legacyAddress && (
        <LegacyLaunchpadPanel legacyAddress={legacyAddress} />
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle>Set Fees</CardTitle><CardDescription>In native {currency}</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <div><Label>Deployment fee ({currency})</Label><Input value={newDeployFee} onChange={(e)=>setNewDeployFee(e.target.value)} placeholder="2000" /></div>
            <div><Label>Launch fee ({currency})</Label><Input value={newLaunchFee} onChange={(e)=>setNewLaunchFee(e.target.value)} placeholder="2000" /></div>
            <Button disabled={busy || !newDeployFee || !newLaunchFee} onClick={() => tx('setFees', [parseEther(newDeployFee), parseEther(newLaunchFee)], 'Fees updated')}>Update Fees</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Platform Fee %</CardTitle><CardDescription>Max 50</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <Input value={newPctFee} onChange={(e)=>setNewPctFee(e.target.value)} placeholder="10" />
            <Button disabled={busy || !newPctFee} onClick={() => tx('setPlatformFeePercent', [BigInt(newPctFee)], 'Platform fee updated')}>Update</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Treasury</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Input value={newTreasury} onChange={(e)=>setNewTreasury(e.target.value)} placeholder="0x..." />
            <Button disabled={busy || !isAddress(newTreasury)} onClick={() => tx('setTreasury', [newTreasury as Address], 'Treasury updated')}>Update</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>QuickSwap Router</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Input value={newQuickSwap} onChange={(e)=>setNewQuickSwap(e.target.value)} placeholder="0x..." />
            <Button disabled={busy || !isAddress(newQuickSwap)} onClick={() => tx('setQuickSwap', [newQuickSwap as Address], 'QuickSwap router set')}>Update</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Duration Limits</CardTitle><CardDescription>seconds</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Min (sec)</Label><Input value={newMin} onChange={(e)=>setNewMin(e.target.value)} placeholder="3600" /></div>
              <div><Label>Max (sec)</Label><Input value={newMax} onChange={(e)=>setNewMax(e.target.value)} placeholder="31536000" /></div>
            </div>
            <Button disabled={busy || !newMin || !newMax} onClick={() => tx('setDurationLimits', [BigInt(newMin), BigInt(newMax)], 'Duration updated')}>Update</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>User Tier</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Input value={tierUser} onChange={(e)=>setTierUser(e.target.value)} placeholder="0x... user" />
            <Input value={tierVal} onChange={(e)=>setTierVal(e.target.value)} placeholder="tier (0-255)" />
            <Button disabled={busy || !isAddress(tierUser)} onClick={() => tx('setUserTier', [tierUser as Address, Number(tierVal)], 'Tier set')}>Set Tier</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Blacklist</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Input value={blkUser} onChange={(e)=>setBlkUser(e.target.value)} placeholder="0x... user" />
            <div className="flex gap-2">
              <Button size="sm" variant={blkOn ? 'default' : 'outline'} onClick={() => setBlkOn(true)}>Add</Button>
              <Button size="sm" variant={!blkOn ? 'default' : 'outline'} onClick={() => setBlkOn(false)}>Remove</Button>
            </div>
            <Button disabled={busy || !isAddress(blkUser)} onClick={() => tx('setBlacklist', [blkUser as Address, blkOn], 'Blacklist updated')}>Update</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Verify External Token</CardTitle><CardDescription>Releases launch fee to treasury</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <Input value={verifyId} onChange={(e)=>setVerifyId(e.target.value)} placeholder="projectId" />
            <Button disabled={busy || !verifyId} onClick={() => tx('verifyExternalToken', [BigInt(verifyId)], 'Verified')}>
              <CheckCircle2 className="w-4 h-4 mr-2"/>Verify
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Reject External Token</CardTitle><CardDescription>Refunds launch fee to creator</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <Input value={rejectId} onChange={(e)=>setRejectId(e.target.value)} placeholder="projectId" />
            <Input value={rejectReason} onChange={(e)=>setRejectReason(e.target.value)} placeholder="reason" />
            <Button variant="destructive" disabled={busy || !rejectId} onClick={() => tx('rejectExternalToken', [BigInt(rejectId), rejectReason], 'Rejected')}>
              <XCircle className="w-4 h-4 mr-2"/>Reject
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Project Escrows ({escrows?.[0]?.length ?? 0})</CardTitle>
          <CardDescription>Admin emergency withdraw. Funds go to treasury.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {escrows?.[0]?.map((id, i) => {
            const addr = escrows[1][i];
            const tBal = escrows[2][i];
            const gBal = escrows[3][i];
            if (!addr || addr === '0x0000000000000000000000000000000000000000') return null;
            return (
              <div key={id.toString()} className="border rounded p-3 text-xs flex items-center justify-between gap-2">
                <div className="font-mono flex-1">
                  <div>#{id.toString()} · escrow: {addr}</div>
                  <div>Tokens: {formatEther(tBal)} · {currency}: {formatEther(gBal)}</div>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" disabled={busy || tBal === 0n} onClick={() => tx('adminWithdrawEscrow', [id, true, false], `Tokens withdrawn from #${id}`)}>WD Tokens</Button>
                  <Button size="sm" variant="outline" disabled={busy || gBal === 0n} onClick={() => tx('adminWithdrawEscrow', [id, false, true], `${currency} withdrawn from #${id}`)}>WD {currency}</Button>
                  <Button size="sm" variant="destructive" disabled={busy || (tBal === 0n && gBal === 0n)} onClick={() => tx('adminWithdrawEscrow', [id, true, true], `All withdrawn from #${id}`)}>WD All</Button>
                </div>
              </div>
            );
          })}
          {!escrows?.[0]?.length && <p className="text-sm text-muted-foreground">No escrows yet.</p>}
        </CardContent>
      </Card>
    </div>
  );
}

function LegacyLaunchpadPanel({ legacyAddress }: { legacyAddress: `0x${string}` }) {
  const { address: account } = useAccount();
  const { toast } = useToast();
  const activeChainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const contract = { address: legacyAddress as `0x${string}`, abi: LAUNCHPAD_FACTORY_ABI, chainId: gravityChain.id } as const;

  const { data: owner } = useReadContract({ ...contract, functionName: 'owner' });
  const { data: deploymentFee } = useReadContract({ ...contract, functionName: 'deploymentFee' });
  const { data: launchFee } = useReadContract({ ...contract, functionName: 'launchFee' });
  const { data: platformFeePct } = useReadContract({ ...contract, functionName: 'platformFeePercent' });

  const { writeContractAsync, isPending } = useWriteContract();
  const [hash, setHash] = useState<`0x${string}` | undefined>();
  const { isLoading: isConfirming } = useWaitForTransactionReceipt({ hash });
  const busy = isPending || isConfirming;

  const tx = async (fn: string, args: any[], msg: string) => {
    try {
      if (activeChainId !== gravityChain.id) {
        await switchChainAsync({ chainId: gravityChain.id });
      }
      const h = await writeContractAsync({ ...contract, functionName: fn, args } as unknown as Parameters<typeof writeContractAsync>[0]);
      setHash(h);
      toast({ title: msg, description: `Tx: ${h.slice(0, 10)}...` });
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Transaction failed', description: e?.shortMessage || e?.message });
    }
  };

  const isOwner = account && owner && (owner as string).toLowerCase() === account.toLowerCase();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Launchpad Legacy — Gravity</CardTitle>
        <CardDescription>
          Contract: <code className="text-xs">{legacyAddress}</code><br />
          Legacy factory used for deploy+createPresale flow
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="text-sm">Legacy launchpad admin controls.</div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Deployment Fee</Label>
            <p className="font-mono text-sm">{deploymentFee ? formatEther(deploymentFee as bigint) : '—'}</p>
          </div>
          <div>
            <Label>Launch Fee</Label>
            <p className="font-mono text-sm">{launchFee ? formatEther(launchFee as bigint) : '—'}</p>
          </div>
          <div>
            <Label>Platform %</Label>
            <p className="font-mono text-sm">{platformFeePct != null ? String(platformFeePct) : '—'}</p>
          </div>
        </div>

        <div className="mt-4">
          <SetLegacyControls isOwner={Boolean(isOwner)} tx={tx} busy={busy} />
        </div>
      </CardContent>
    </Card>
  );
}

function SetLegacyControls({ isOwner, tx, busy }: any) {
  const [deployment, setDeployment] = useState('');
  const [launch, setLaunch] = useState('');
  const [platform, setPlatform] = useState('');

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input placeholder="deployment fee (G)" value={deployment} onChange={(e) => setDeployment(e.target.value)} />
        <Input placeholder="launch fee (G)" value={launch} onChange={(e) => setLaunch(e.target.value)} />
        <Button disabled={!isOwner || busy} onClick={() => tx('setFees', [parseEther(deployment || '0'), parseEther(launch || '0')], 'Fees updated')}>Set Fees</Button>
      </div>
      <div className="flex gap-2">
        <Input placeholder="platform fee % (100 = 1%)" value={platform} onChange={(e) => setPlatform(e.target.value)} />
        <Button disabled={!isOwner || busy} onClick={() => tx('setPlatformFeePercent', [BigInt(platform || 0)], 'Platform % updated')}>Set Platform %</Button>
      </div>
      <div className="flex gap-2">
        <Button variant="destructive" disabled={!isOwner || busy} onClick={() => tx('withdrawTreasury', [], 'Treasury withdrawn')}>Withdraw Treasury</Button>
      </div>
    </div>
  );
}

export function AdminLaunchpadV3Manager() {
  return (
    <Tabs defaultValue="gravity" className="space-y-4">
      <TabsList>
        <TabsTrigger value="gravity">Gravity</TabsTrigger>
        <TabsTrigger value="monad">Monad</TabsTrigger>
      </TabsList>
      <TabsContent value="gravity"><ChainPanel chainId={gravityChain.id} currency="G" /></TabsContent>
      <TabsContent value="monad"><ChainPanel chainId={monadChain.id} currency="MON" /></TabsContent>
    </Tabs>
  );
}
