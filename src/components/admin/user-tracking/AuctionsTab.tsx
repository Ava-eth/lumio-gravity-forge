import { UserTrackingData } from '@/hooks/useUserTracking';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { formatAddress, formatDate, formatEth } from '@/lib/csv-export';
import { ExternalLink } from 'lucide-react';

interface AuctionsTabProps {
  data: UserTrackingData[] | undefined;
  isLoading: boolean;
  error: Error | null;
}

export default function AuctionsTab({ data, isLoading, error }: AuctionsTabProps) {
  if (isLoading) {
    return <div className="text-center py-8 text-muted-foreground">Loading...</div>;
  }

  if (error) {
    return <div className="text-center py-8 text-destructive">Error: {error.message}</div>;
  }

  if (!data || data.length === 0) {
    return <div className="text-center py-8 text-muted-foreground">No users found</div>;
  }

  // Filter users who have auction activity
  const usersWithAuctions = data.filter(user => 
    user.total_auctions_started > 0 || user.total_auctions_won > 0
  );

  if (usersWithAuctions.length === 0) {
    return <div className="text-center py-8 text-muted-foreground">No auction activity yet</div>;
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>User</TableHead>
            <TableHead>Wallet Address</TableHead>
            <TableHead className="text-center">Auctions Started</TableHead>
            <TableHead className="text-center">Collections</TableHead>
            <TableHead className="text-center">Auctions Won</TableHead>
            <TableHead className="text-right">Total Spent on Wins</TableHead>
            <TableHead>Last Activity</TableHead>
            <TableHead>Joined</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {usersWithAuctions.map((user) => {
            // Determine last auction activity
            const lastAuctionTime = [
              user.last_auction_start_time,
              user.last_auction_won_time
            ]
              .filter(Boolean)
              .sort()
              .reverse()[0];

            return (
              <TableRow key={user.user_id}>
                <TableCell className="font-medium">
                  {user.display_name || 'Anonymous'}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <code className="text-xs bg-muted px-2 py-1 rounded">
                      {formatAddress(user.wallet_address)}
                    </code>
                    <a
                      href={`https://explorer.gravity.xyz/address/${user.wallet_address}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  {user.total_auctions_started > 0 ? (
                    <Badge variant="secondary">
                      {user.total_auctions_started}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell className="text-center">
                  {user.collections_auctioned > 0 ? (
                    <Badge variant="outline">
                      {user.collections_auctioned} collection{user.collections_auctioned !== 1 ? 's' : ''}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell className="text-center">
                  {user.total_auctions_won > 0 ? (
                    <Badge variant="secondary" className="bg-green-500/10 text-green-700 dark:text-green-400">
                      {user.total_auctions_won}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono text-sm">
                  {user.total_auction_spent > 0 ? (
                    formatEth(user.total_auction_spent)
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {formatDate(lastAuctionTime)}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {formatDate(user.user_joined_at)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
