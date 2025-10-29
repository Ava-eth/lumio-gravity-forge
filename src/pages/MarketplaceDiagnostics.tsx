import { useMarketplaceDiagnostics, logMarketplaceConfig } from '@/hooks/useMarketplaceDiagnostics';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, CheckCircle, XCircle } from 'lucide-react';

/**
 * Diagnostics page to check marketplace fee configuration
 * Navigate to /diagnostics to view
 */
export default function MarketplaceDiagnostics() {
  const diagnostics = useMarketplaceDiagnostics();

  const handleLogToConsole = () => {
    logMarketplaceConfig(diagnostics);
  };

  return (
    <div className="container mx-auto py-12 px-4">
      <h1 className="text-4xl font-bold mb-8">Marketplace Diagnostics</h1>
      
      <Card className="p-6 space-y-6">
        <div>
          <h2 className="text-2xl font-semibold mb-4">Platform Fee Configuration</h2>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <span className="font-medium">Marketplace Fee (Raw)</span>
              <span className="font-mono">{diagnostics.marketplaceFee}</span>
            </div>
            
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <span className="font-medium">Fee Percentage</span>
              <span className="font-mono">{diagnostics.feePercentage}%</span>
            </div>
            
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <span className="font-medium">Treasury Address</span>
              <span className="font-mono text-sm">{diagnostics.treasury || 'Not set'}</span>
            </div>
            
          </div>
        </div>

        <div>
          <h2 className="text-2xl font-semibold mb-4">Issues Detected</h2>
          
          <div className="space-y-3">
            <Alert variant={diagnostics.diagnostics.feeIsZero ? 'destructive' : 'default'}>
              {diagnostics.diagnostics.feeIsZero ? (
                <XCircle className="h-4 w-4" />
              ) : (
                <CheckCircle className="h-4 w-4" />
              )}
              <AlertDescription>
                {diagnostics.diagnostics.feeIsZero 
                  ? '❌ CRITICAL: Marketplace fee is set to 0! No platform fees will be collected.'
                  : '✅ Marketplace fee is configured correctly'}
              </AlertDescription>
            </Alert>

            <Alert variant={diagnostics.diagnostics.treasuryIsZeroAddress ? 'destructive' : 'default'}>
              {diagnostics.diagnostics.treasuryIsZeroAddress ? (
                <XCircle className="h-4 w-4" />
              ) : (
                <CheckCircle className="h-4 w-4" />
              )}
              <AlertDescription>
                {diagnostics.diagnostics.treasuryIsZeroAddress
                  ? '❌ CRITICAL: Treasury address is 0x0! Fees cannot be collected.'
                  : '✅ Treasury address is set correctly'}
              </AlertDescription>
            </Alert>

            <Alert variant={diagnostics.diagnostics.feeMatches ? 'default' : 'destructive'}>
              {diagnostics.diagnostics.feeMatches ? (
                <CheckCircle className="h-4 w-4" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
              <AlertDescription>
                {diagnostics.diagnostics.feeMatches
                  ? '✅ Fee matches expected value (250 = 2.5%)'
                  : `⚠️ Fee is ${diagnostics.marketplaceFee}, expected 250 (2.5%)`}
              </AlertDescription>
            </Alert>
          </div>
        </div>

        <div className="pt-4">
          <Button onClick={handleLogToConsole} className="w-full">
            Log Full Diagnostics to Console
          </Button>
        </div>

        <div className="text-sm text-muted-foreground space-y-2">
          <p><strong>How Platform Fees Work:</strong></p>
          <ol className="list-decimal list-inside space-y-1 ml-4">
            <li>Buyer pays full listing price (e.g., 100 G)</li>
            <li>Smart contract receives 100 G</li>
            <li>Contract calculates: fee = (100 G × 250) / 10000 = 2.5 G</li>
            <li>Contract sends 2.5 G to treasury address</li>
            <li>Contract sends remaining 97.5 G to seller (minus royalties)</li>
          </ol>
          <p className="mt-4"><strong>If fees aren't being received:</strong></p>
          <ul className="list-disc list-inside space-y-1 ml-4">
            <li>Check if marketplaceFee is 0 (should be 250)</li>
            <li>Check if treasury address is set correctly</li>
            <li>Check if treasury address has permission to receive funds</li>
            <li>Verify transactions on block explorer to see where funds went</li>
          </ul>
        </div>
      </Card>
    </div>
  );
}
