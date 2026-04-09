import { useOpenMarketAllItems } from "@/hooks/useOpenMarketAllItems";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ExternalLink, CheckCircle, XCircle, Clock, Pause } from "lucide-react";
import { formatEther } from "viem";
import { useAccount } from "wagmi";
import { monadChain } from "@/config/chains";

export function AllMarketItemsSection() {
  const { items, loading, error } = useOpenMarketAllItems();
  const { chain } = useAccount();
  const explorerBase = chain?.id === monadChain.id ? 'https://explorer.monad.xyz' : 'https://explorer.gravity.xyz';

  if (loading) {
    return (
      <div className="space-y-2">
        {[...Array(10)].map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-500">Error loading marketplace items: {error}</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No marketplace items found</p>
      </div>
    );
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "active":
        return <Clock className="w-4 h-4 text-green-500" />;
      case "sold":
        return <CheckCircle className="w-4 h-4 text-blue-500" />;
      case "expired":
        return <XCircle className="w-4 h-4 text-orange-500" />;
      case "cancelled":
        return <Pause className="w-4 h-4 text-gray-500" />;
      default:
        return null;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      active: "default",
      sold: "secondary",
      expired: "outline",
      cancelled: "outline",
    };
    return (
      <Badge variant={variants[status] || "outline"} className="flex items-center gap-1">
        {getStatusIcon(status)}
        {status.toUpperCase()}
      </Badge>
    );
  };

  return (
    <div>
      <div className="mb-4">
        <p className="text-sm text-muted-foreground">
          Total <strong>{items.length}</strong> item{items.length !== 1 ? "s" : ""} found
        </p>
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Token</TableHead>
              <TableHead>Collection</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Quantity</TableHead>
              <TableHead>Seller</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.listId}>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm">#{item.tokenId}</span>
                    {item.verified && (
                      <Badge variant="outline" className="text-xs bg-green-500/10 text-green-500 border-green-500/20">
                        ✓
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <span className="text-xs font-mono">
                    {item.token.slice(0, 6)}...{item.token.slice(-4)}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex items-baseline gap-1">
                    <span className="font-bold">{formatEther(BigInt(item.pricePerUnit))}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.payToken === "0x0000000000000000000000000000000000000000" ? "G" : "ERC20"}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <span className="text-sm">{item.quantity}</span>
                </TableCell>
                <TableCell>
                  <a
                    href={`${explorerBase}/address/${item.seller}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs hover:text-lumio-primary flex items-center gap-1"
                  >
                    {item.seller.slice(0, 6)}...{item.seller.slice(-4)}
                  </a>
                </TableCell>
                <TableCell>
                  {getStatusBadge(item.status)}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {new Date(item.expiresAt).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  <a
                    href={`${explorerBase}/tx/${item.transactionHash || ""}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-lumio-primary"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-3">
        {items.map((item) => (
          <Card key={item.listId} className="p-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium font-mono">#{item.tokenId}</span>
                {getStatusBadge(item.status)}
              </div>
              
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Price:</span>
                  <div className="font-bold">{formatEther(BigInt(item.pricePerUnit))} G</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Quantity:</span>
                  <div>{item.quantity}</div>
                </div>
              </div>

              <div className="text-xs">
                <span className="text-muted-foreground">Seller: </span>
                <span className="font-mono">{item.seller.slice(0, 6)}...{item.seller.slice(-4)}</span>
              </div>

              <div className="text-xs text-muted-foreground">
                Expires: {new Date(item.expiresAt).toLocaleDateString()}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
