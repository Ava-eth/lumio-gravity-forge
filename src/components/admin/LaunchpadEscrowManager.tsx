import { useState } from 'react';
import { useLaunchpadEscrows, useLaunchpadFactory } from '@/hooks/useLaunchpadFactory';
import { useWaitForTransactionReceipt } from 'wagmi';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Loader2, Wallet, Coins, RefreshCw, ExternalLink, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { gravityChain, monadChain } from '@/config/chains';

interface EscrowData {
  projectId: number;
  escrowAddress: string;
  tokenBalance: string;
  gBalance: string;
}

function EscrowTable({
  chainId,
  chainName,
  currency,
  explorerBase,
}: {
  chainId: number;
  chainName: string;
  currency: string;
  explorerBase: string;
}) {
  const { escrows, isLoading, refetch } = useLaunchpadEscrows(chainId);
  const { adminWithdrawEscrow, hash, isPending, isConfirming } = useLaunchpadFactory(chainId);

  const [selectedProject, setSelectedProject] = useState<number | null>(null);
  const [withdrawTokens, setWithdrawTokens] = useState(true);
  const [withdrawG, setWithdrawG] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const { isSuccess: txSuccess } = useWaitForTransactionReceipt({ hash });

  const handleWithdrawClick = (projectId: number) => {
    setSelectedProject(projectId);
    setWithdrawTokens(true);
    setWithdrawG(true);
    setDialogOpen(true);
  };

  const handleConfirmWithdraw = async () => {
    if (selectedProject === null) return;
    const result = await adminWithdrawEscrow(selectedProject, withdrawTokens, withdrawG);
    if (result) {
      setTimeout(() => { refetch(); setDialogOpen(false); }, 3000);
    }
  };

  const selectedEscrow = escrows.find(e => e.projectId === selectedProject);
  const hasNonZeroBalance = (escrow: EscrowData) => parseFloat(escrow.tokenBalance) > 0 || parseFloat(escrow.gBalance) > 0;
  const totalTokens = escrows.reduce((sum, e) => sum + parseFloat(e.tokenBalance), 0);
  const totalNative = escrows.reduce((sum, e) => sum + parseFloat(e.gBalance), 0);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Escrows</p>
                <p className="text-2xl font-bold mt-1">{escrows.length}</p>
              </div>
              <Wallet className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Tokens Held</p>
                <p className="text-2xl font-bold mt-1">{totalTokens.toLocaleString()}</p>
              </div>
              <Coins className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total {currency} Held</p>
                <p className="text-2xl font-bold mt-1">{totalNative.toFixed(4)} {currency}</p>
              </div>
              <Coins className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Escrow Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Project Escrows ({chainName})</CardTitle>
            <CardDescription>Manage escrow wallets for {chainName} launchpad projects</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isLoading}>
            <RefreshCw className={cn("h-4 w-4 mr-2", isLoading && "animate-spin")} />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : escrows.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Wallet className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No escrow contracts found on {chainName}</p>
              <p className="text-sm">Escrows are created when launchpad projects are deployed</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Project ID</TableHead>
                  <TableHead>Escrow Address</TableHead>
                  <TableHead className="text-right">Token Balance</TableHead>
                  <TableHead className="text-right">{currency} Balance</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {escrows.map((escrow) => (
                  <TableRow key={escrow.projectId}>
                    <TableCell><Badge variant="outline">#{escrow.projectId}</Badge></TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <code className="text-xs bg-muted px-2 py-1 rounded">
                          {escrow.escrowAddress.slice(0, 8)}...{escrow.escrowAddress.slice(-6)}
                        </code>
                        <a href={`${explorerBase}/address/${escrow.escrowAddress}`} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground transition-colors">
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono">{parseFloat(escrow.tokenBalance).toLocaleString()}</TableCell>
                    <TableCell className="text-right font-mono">{parseFloat(escrow.gBalance).toFixed(4)} {currency}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant={hasNonZeroBalance(escrow) ? "default" : "outline"} disabled={!hasNonZeroBalance(escrow) || isPending || isConfirming} onClick={() => handleWithdrawClick(escrow.projectId)}>
                        {isPending || isConfirming ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Withdraw'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Withdraw Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              Admin Escrow Withdrawal ({chainName})
            </DialogTitle>
            <DialogDescription>
              You are about to withdraw funds from project #{selectedProject}'s escrow on {chainName}.
              This action should only be used for emergency fund recovery.
            </DialogDescription>
          </DialogHeader>
          {selectedEscrow && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Token Balance</Label>
                  <p className="text-lg font-mono">{parseFloat(selectedEscrow.tokenBalance).toLocaleString()}</p>
                </div>
                <div className="space-y-2">
                  <Label>{currency} Balance</Label>
                  <p className="text-lg font-mono">{parseFloat(selectedEscrow.gBalance).toFixed(4)} {currency}</p>
                </div>
              </div>
              <div className="space-y-3 pt-4 border-t">
                <Label>What to withdraw:</Label>
                <div className="flex items-center space-x-2">
                  <Checkbox id={`withdrawTokens-${chainId}`} checked={withdrawTokens} onCheckedChange={(checked) => setWithdrawTokens(checked === true)} />
                  <Label htmlFor={`withdrawTokens-${chainId}`} className="font-normal">Tokens ({parseFloat(selectedEscrow.tokenBalance).toLocaleString()})</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox id={`withdrawG-${chainId}`} checked={withdrawG} onCheckedChange={(checked) => setWithdrawG(checked === true)} />
                  <Label htmlFor={`withdrawG-${chainId}`} className="font-normal">{currency} ({parseFloat(selectedEscrow.gBalance).toFixed(4)})</Label>
                </div>
              </div>
              <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-md text-sm text-yellow-600 dark:text-yellow-400">
                Funds will be sent to your connected wallet (platform owner).
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmWithdraw} disabled={(!withdrawTokens && !withdrawG) || isPending || isConfirming}>
              {isPending || isConfirming ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Processing...</> : 'Confirm Withdrawal'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function LaunchpadEscrowManager() {
  return (
    <Tabs defaultValue="gravity" className="space-y-4">
      <TabsList>
        <TabsTrigger value="gravity">Gravity</TabsTrigger>
        <TabsTrigger value="monad">Monad</TabsTrigger>
      </TabsList>
      <TabsContent value="gravity">
        <EscrowTable chainId={gravityChain.id} chainName="Gravity" currency="G" explorerBase="https://explorer.gravity.xyz" />
      </TabsContent>
      <TabsContent value="monad">
        <EscrowTable chainId={monadChain.id} chainName="Monad" currency="MON" explorerBase="https://explorer.monad.xyz" />
      </TabsContent>
    </Tabs>
  );
}
