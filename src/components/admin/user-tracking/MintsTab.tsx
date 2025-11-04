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
import { formatAddress, formatDate } from '@/lib/csv-export';
import { ExternalLink } from 'lucide-react';

interface MintsTabProps {
  data: UserTrackingData[] | undefined;
  isLoading: boolean;
  error: Error | null;
}

export default function MintsTab({ data, isLoading, error }: MintsTabProps) {
  if (isLoading) {
    return <div className="text-center py-8 text-muted-foreground">Loading...</div>;
  }

  if (error) {
    return <div className="text-center py-8 text-destructive">Error: {error.message}</div>;
  }

  if (!data || data.length === 0) {
    return <div className="text-center py-8 text-muted-foreground">No users found</div>;
  }

  // Filter users who have minted NFTs
  const usersWithMints = data.filter(user => user.total_mints > 0);

  if (usersWithMints.length === 0) {
    return <div className="text-center py-8 text-muted-foreground">No mints yet</div>;
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>User</TableHead>
            <TableHead>Wallet Address</TableHead>
            <TableHead className="text-center">Total Mints</TableHead>
            <TableHead className="text-center">Collections</TableHead>
            <TableHead>Last Mint</TableHead>
            <TableHead>Joined</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {usersWithMints.map((user) => (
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
                <Badge variant="secondary">
                  {user.total_mints}
                </Badge>
              </TableCell>
              <TableCell className="text-center">
                <Badge variant="outline">
                  {user.collections_minted_from} collection{user.collections_minted_from !== 1 ? 's' : ''}
                </Badge>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {formatDate(user.last_mint_time)}
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {formatDate(user.user_joined_at)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
