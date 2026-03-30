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
import { ChainBadge } from '@/components/ui/chain-badge';

interface CollectionsTabProps {
  data: UserTrackingData[] | undefined;
  isLoading: boolean;
  error: Error | null;
}

export default function CollectionsTab({ data, isLoading, error }: CollectionsTabProps) {
  if (isLoading) {
    return <div className="text-center py-8 text-muted-foreground">Loading...</div>;
  }

  if (error) {
    return <div className="text-center py-8 text-destructive">Error: {error.message}</div>;
  }

  if (!data || data.length === 0) {
    return <div className="text-center py-8 text-muted-foreground">No users found</div>;
  }

  // Filter users who have deployed collections
  const usersWithCollections = data.filter(user => user.total_collections_deployed > 0);

  if (usersWithCollections.length === 0) {
    return <div className="text-center py-8 text-muted-foreground">No collections deployed yet</div>;
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>User</TableHead>
            <TableHead>Wallet Address</TableHead>
            <TableHead className="text-center">Collections Deployed</TableHead>
            <TableHead>Collection Names</TableHead>
            <TableHead>Last Deployed</TableHead>
            <TableHead>Joined</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {usersWithCollections.map((user) => (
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
                  {user.total_collections_deployed}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="max-w-xs">
                  {user.deployed_collection_names && user.deployed_collection_names.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {user.deployed_collection_names.slice(0, 3).map((name, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs">
                          {name}
                        </Badge>
                      ))}
                      {user.deployed_collection_names.length > 3 && (
                        <Badge variant="outline" className="text-xs">
                          +{user.deployed_collection_names.length - 3} more
                        </Badge>
                      )}
                    </div>
                  ) : (
                    <span className="text-muted-foreground text-sm">No names available</span>
                  )}
                </div>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {formatDate(user.last_deploy_time)}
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
