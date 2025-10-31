/**
 * Metadata Explorer Fix Component
 * 
 * Workaround for Gravity Explorer metadata display issue.
 * Converts IPFS URLs to HTTP gateway format that explorers can fetch.
 */

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useToast } from "@/hooks/use-toast";
import { NFT_COLLECTION_ABI } from "@/config/contracts";
import { AlertCircle, CheckCircle2, Loader2, ExternalLink } from "lucide-react";

interface MetadataExplorerFixProps {
  contractAddress: string;
}

export function MetadataExplorerFix({ contractAddress }: MetadataExplorerFixProps) {
  const [ipfsUrl, setIpfsUrl] = useState("");
  const [convertedUrl, setConvertedUrl] = useState("");
  const { toast } = useToast();
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const convertToHttpGateway = (input: string): string => {
    let url = input.trim();

    if (url.startsWith("http://") || url.startsWith("https://")) {
      const cidMatch = url.match(/\/ipfs\/([a-zA-Z0-9]+)/);
      if (cidMatch) {
        url = cidMatch[1];
      } else {
        return url.endsWith("/") ? url : `${url}/`;
      }
    }

    if (url.startsWith("ipfs://")) {
      url = url.replace("ipfs://", "");
    }

    url = url.replace(/\/$/, "");
    return `https://ipfs.io/ipfs/${url}/`;
  };

  const handleConvert = () => {
    if (!ipfsUrl) {
      toast({
        title: "Input Required",
        description: "Please enter an IPFS URL or CID",
        variant: "destructive",
      });
      return;
    }

    try {
      const converted = convertToHttpGateway(ipfsUrl);
      setConvertedUrl(converted);
      toast({
        title: "URL Converted",
        description: "Preview the converted URL below",
      });
    } catch (error) {
      toast({
        title: "Conversion Error",
        description: "Failed to convert URL. Please check the format.",
        variant: "destructive",
      });
    }
  };

  const handleSetBaseURI = async () => {
    if (!convertedUrl) {
      toast({
        title: "No URL",
        description: "Please convert a URL first",
        variant: "destructive",
      });
      return;
    }

    try {
      writeContract({
        address: contractAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: "setBaseURI",
        args: [convertedUrl],
      });

      toast({
        title: "Transaction Submitted",
        description: "Setting baseURI for Gravity Explorer compatibility...",
      });
    } catch (error: any) {
      console.error("Error setting baseURI:", error);
      toast({
        title: "Transaction Failed",
        description: error.message || "Failed to set baseURI",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="border-orange-500/50 bg-orange-500/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-orange-600">
          <AlertCircle className="w-5 h-5" />
          Gravity Explorer Metadata Fix
        </CardTitle>
        <CardDescription>
          Convert IPFS URLs to HTTP gateway format for Gravity Explorer compatibility
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Gravity Explorer cannot fetch <code>ipfs://</code> URLs directly. This tool converts them to HTTP gateway URLs (e.g., <code>https://ipfs.io/ipfs/...</code>)
          </AlertDescription>
        </Alert>

        <div className="space-y-2">
          <label className="text-sm font-medium">IPFS URL or CID</label>
          <div className="flex gap-2">
            <Input
              placeholder="ipfs://QmXXX... or QmXXX... or https://..."
              value={ipfsUrl}
              onChange={(e) => setIpfsUrl(e.target.value)}
              className="flex-1"
            />
            <Button onClick={handleConvert} variant="outline">
              Convert
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Paste your IPFS URL, CID, or any IPFS gateway URL
          </p>
        </div>

        {convertedUrl && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-green-600">Converted URL (Preview)</label>
            <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-md">
              <code className="text-xs break-all">{convertedUrl}</code>
            </div>
            <a
              href={convertedUrl + "0.json"}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-600 hover:underline flex items-center gap-1"
            >
              Test URL (opens 0.json)
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        <Button
          onClick={handleSetBaseURI}
          disabled={!convertedUrl || isPending || isConfirming}
          className="w-full"
          variant="default"
        >
          {isPending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Waiting for Confirmation...
            </>
          ) : isConfirming ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Transaction Confirming...
            </>
          ) : isSuccess ? (
            <>
              <CheckCircle2 className="w-4 h-4 mr-2" />
              BaseURI Set Successfully!
            </>
          ) : (
            "Set BaseURI for Explorer"
          )}
        </Button>

        {isSuccess && (
          <Alert className="border-green-500 bg-green-500/10">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-600">
              BaseURI updated! Wait 2-5 minutes for Gravity Explorer to refresh, then check your NFTs.
            </AlertDescription>
          </Alert>
        )}

        <div className="text-xs text-muted-foreground space-y-1 pt-2 border-t">
          <p className="font-semibold">How it works:</p>
          <ol className="list-decimal list-inside space-y-1 ml-2">
            <li>Paste your IPFS URL or CID</li>
            <li>Click "Convert" to preview HTTP gateway URL</li>
            <li>Click "Set BaseURI" and confirm transaction</li>
            <li>Wait 2-5 minutes for explorer to update</li>
            <li>Your NFT metadata will now display on Gravity Explorer</li>
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}
