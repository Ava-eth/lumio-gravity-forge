import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Download, Users, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { useAdminPrivileges } from "@/hooks/useAdminPrivileges";

interface ContributorsTableProps {
  projectId: string;
  chainProjectId?: number;
  tokenPrice: number;
  tokenSymbol: string;
}

interface ContributionRow {
  id: string;
  contributor_wallet: string;
  amount: number;
  tokens_allocated: number;
  created_at: string;
  network: string | null;
  refunded: boolean | null;
}

const ContributorsTable = ({ projectId, chainProjectId, tokenPrice, tokenSymbol }: ContributorsTableProps) => {
  const { isAdmin } = useAdminPrivileges();
  const [page, setPage] = useState(0);
  const pageSize = 20;

  const { data, isLoading } = useQuery({
    queryKey: ["contributors", projectId, chainProjectId ?? null, page],
    queryFn: async () => {
      const baseQuery = supabase
        .from("launchpad_contributions")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(page * pageSize, (page + 1) * pageSize - 1);

      let response = await baseQuery.eq("project_id", projectId);

      if ((!response.data || response.data.length === 0) && chainProjectId != null) {
        response = await baseQuery.eq("chain_project_id", chainProjectId as any);
      }

      const { data, error, count } = response;

      if (error) throw error;
      return {
        rows: (data || []).map((d: any) => ({
          id: d.id,
          contributor_wallet: d.contributor_wallet,
          amount: d.amount,
          tokens_allocated: d.tokens_allocated,
          created_at: d.created_at,
          network: d.network || null,
          refunded: d.refunded,
        })) as ContributionRow[],
        total: count || 0,
      };
    },
  });

  const rows = data?.rows || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / pageSize);

  const shortenWallet = (wallet: string) =>
    `${wallet.slice(0, 6)}...${wallet.slice(-4)}`;

  const getExpectedClaim = (amount: number) => {
    if (!tokenPrice || tokenPrice === 0) return 0;
    return amount / tokenPrice;
  };

  const downloadCSV = async () => {
    // Fetch all contributions for CSV
    const baseQuery = supabase
      .from("launchpad_contributions")
      .order("created_at", { ascending: false });

    let response = await baseQuery.select("*").eq("project_id", projectId);
    if ((!response.data || response.data.length === 0) && chainProjectId != null) {
      response = await baseQuery.select("*").eq("chain_project_id", chainProjectId as any);
    }

    const { data: allData, error } = response;

    if (error || !allData) return;

    const headers = ["Wallet", "Contribution (G)", "Expected Claim (" + tokenSymbol + ")", "Network", "Date & Time", "Refunded"];
    const csvRows = allData.map((row: any) => [
      row.contributor_wallet,
      row.amount,
      getExpectedClaim(row.amount).toFixed(4),
      row.network || "gravity",
      format(new Date(row.created_at), "yyyy-MM-dd HH:mm:ss"),
      row.refunded ? "Yes" : "No",
    ]);

    const csv = [headers, ...csvRows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `contributors-${projectId.slice(0, 8)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Contributors ({total})
          </CardTitle>
          {isAdmin && (
            <Button variant="outline" size="sm" onClick={downloadCSV}>
              <Download className="h-4 w-4 mr-1.5" />
              Export CSV
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            No contributions yet.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Wallet</TableHead>
                    <TableHead className="text-right">Amount (G)</TableHead>
                    <TableHead className="text-right">Expected Claim</TableHead>
                    <TableHead>Network</TableHead>
                    <TableHead>Date & Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono text-xs">
                        {shortenWallet(row.contributor_wallet)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {row.amount.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      </TableCell>
                      <TableCell className="text-right">
                        {getExpectedClaim(row.amount).toLocaleString(undefined, { maximumFractionDigits: 4 })} {tokenSymbol}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {row.network || "gravity"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {format(new Date(row.created_at), "MMM dd, yyyy HH:mm")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <p className="text-xs text-muted-foreground">
                  Page {page + 1} of {totalPages}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
                    Previous
                  </Button>
                  <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default ContributorsTable;
