import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useWriteContract, useWaitForTransactionReceipt, useAccount, useSwitchChain } from "wagmi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle, XCircle, Clock, Loader2, Network } from "lucide-react";
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from "@/config/contracts";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { gravityChain } from "@/config/wagmi";

interface VerificationRequest {
  id: string;
  contract_address: string;
  contract_name: string;
  contract_symbol: string;
  owner_wallet: string;
  mint_price: number;
  total_supply: number;
  status: "pending" | "approved" | "rejected";
  admin_notes: string | null;
  requested_at: string;
  reviewed_at: string | null;
  reviewed_by_wallet: string | null;
}

export default function CollectionVerificationManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { address, chain } = useAccount();
  const { switchChain } = useSwitchChain();
  const [selectedRequest, setSelectedRequest] = useState<VerificationRequest | null>(null);
  const [rejectRequest, setRejectRequest] = useState<VerificationRequest | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "rejected">("pending");
  const isOnGravityChain = chain?.id === gravityChain.id; // Fetch verification requests

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["verification-requests", statusFilter],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("collection_verification_requests")
        .select("*")
        .eq("status", statusFilter)
        .order("requested_at", { ascending: false });

      if (error) throw error;
      return data as VerificationRequest[];
    },
  }); // Contract write for setting collection allowed

  const { writeContract, data: hash, isPending: isWriting } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash }); // Update request status mutation

  const updateStatusMutation = useMutation({
    mutationFn: async ({
      requestId,
      status,
      notes,
      reviewerWallet,
      contractAddress,
    }: {
      requestId: string;
      status: "approved" | "rejected";
      notes: string;
      reviewerWallet: string;
      contractAddress: string;
    }) => {
      // Update verification request status
      const { error: requestError } = await supabase
        .from("collection_verification_requests")
        .update({
          status,
          admin_notes: notes,
          reviewed_at: new Date().toISOString(),
          reviewed_by_wallet: reviewerWallet,
        })
        .eq("id", requestId);

      if (requestError) throw requestError; // If approved, update user_contracts to set is_verified = true

      if (status === "approved") {
        const { error: contractError } = await supabase
          .from("user_contracts")
          .update({ is_verified: true })
          .eq("contract_address", contractAddress.toLowerCase());

        if (contractError) {
          console.error("Failed to update user_contracts:", contractError);
          throw contractError;
        }
      }

      return { status };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["verification-requests"] });
      toast({
        title: data.status === "approved" ? "Collection Approved" : "Request Rejected",
        description:
          data.status === "approved"
            ? "Collection has been approved and added to marketplace"
            : "Verification request has been rejected",
        variant: data.status === "approved" ? "default" : "destructive",
      }); // These will be cleared by the useEffect watching updateStatusMutation.isSuccess
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleApprove = async (request: VerificationRequest) => {
    try {
      if (!address) {
        toast({
          title: "Wallet Not Connected",
          description: "Please connect your wallet to approve collections",
          variant: "destructive",
        });
        return;
      } // Check if on Gravity chain

      if (!isOnGravityChain) {
        toast({
          title: "Wrong Network",
          description: "Please switch to Gravity Alpha Mainnet to approve collections",
          variant: "destructive",
          action: switchChain ? (
            <Button size="sm" variant="outline" onClick={() => switchChain({ chainId: gravityChain.id })}>
                            <Network className="w-4 h-4 mr-2" />              Switch Network            {" "}
            </Button>
          ) : undefined,
        });
        return;
      } // First, call the blockchain function to allow the collection

      writeContract({
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        abi: MARKETPLACE_ABI,
        functionName: "setCollectionAllowed",
        args: [request.contract_address as `0x${string}`, true],
        account: address,
        chain: gravityChain,
      }); // The success will be handled by the transaction receipt
    } catch (error: any) {
      toast({
        title: "Approval Failed",
        description: error.message || "Failed to approve collection on blockchain",
        variant: "destructive",
      });
    }
  }; // Update status after successful blockchain transaction

  const handleStatusUpdate = async (requestId: string, status: "approved" | "rejected") => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: userData } = await supabase.from("users").select("wallet_address").eq("id", user.id).single();

    if (!userData?.wallet_address) {
      toast({
        title: "Error",
        description: "Could not find wallet address",
        variant: "destructive",
      });
      return;
    }

    updateStatusMutation.mutate({
      requestId,
      status,
      notes: adminNotes,
      reviewerWallet: userData.wallet_address,
      contractAddress: selectedRequest?.contract_address || rejectRequest?.contract_address || "",
    });
  };

  const handleDeleteRequest = async (requestId: string) => {
    if (!confirm("Are you sure you want to delete this verification request? This action cannot be undone.")) {
      return;
    }

    try {
      const { error } = await supabase.from("collection_verification_requests").delete().eq("id", requestId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Verification request has been deleted",
      });

      queryClient.invalidateQueries({ queryKey: ["verification-requests"] });
    } catch (error: any) {
      console.error("Error deleting request:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to delete request",
        variant: "destructive",
      });
    }
  }; // Handle successful blockchain transaction

  useEffect(() => {
    if (isSuccess && selectedRequest && !updateStatusMutation.isPending) {
      handleStatusUpdate(selectedRequest.id, "approved"); // Clear selected request after successful update
      // This will remove the spinning state and refresh the list
    }
  }, [isSuccess]); // Clear selected request when mutation succeeds

  useEffect(() => {
    if (updateStatusMutation.isSuccess) {
      setSelectedRequest(null);
      setAdminNotes("");
    }
  }, [updateStatusMutation.isSuccess]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <Badge variant="secondary">
            <Clock className="w-3 h-3 mr-1" /> Pending
          </Badge>
        );
      case "approved":
        return (
          <Badge variant="default" className="bg-green-500">
            <CheckCircle className="w-3 h-3 mr-1" /> Approved
          </Badge>
        );
      case "rejected":
        return (
          <Badge variant="destructive">
            <XCircle className="w-3 h-3 mr-1" /> Rejected
          </Badge>
        );
      default:
        return null;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <Card>
           {" "}
      <CardHeader>
                <CardTitle>Collection Verification Requests</CardTitle>     {" "}
      </CardHeader>
           {" "}
      <CardContent>
               {" "}
        <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
                   {" "}
          <TabsList className="mb-4">
                        <TabsTrigger value="pending">Pending</TabsTrigger>           {" "}
            <TabsTrigger value="approved">Approved</TabsTrigger>           {" "}
            <TabsTrigger value="rejected">Rejected</TabsTrigger>         {" "}
          </TabsList>
                   {" "}
          <TabsContent value={statusFilter}>
                       {" "}
            {isLoading ? (
              <div className="flex justify-center py-8">
                                <Loader2 className="w-6 h-6 animate-spin" />             {" "}
              </div>
            ) : requests.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                                No {statusFilter} requests found              {" "}
              </div>
            ) : (
              <Table>
                               {" "}
                <TableHeader>
                                   {" "}
                  <TableRow>
                                        <TableHead>Collection</TableHead>                   {" "}
                    <TableHead>Contract Address</TableHead>                    <TableHead>Owner</TableHead>             
                          <TableHead>Mint Price</TableHead>                    <TableHead>Supply</TableHead>           
                            <TableHead>Requested</TableHead>                    <TableHead>Status</TableHead>           
                            <TableHead>Actions</TableHead>                 {" "}
                  </TableRow>
                                 {" "}
                </TableHeader>
                               {" "}
                <TableBody>
                                   {" "}
                  {requests.map((request) => (
                    <TableRow key={request.id}>
                                           {" "}
                      <TableCell>
                                               {" "}
                        <div>
                                                    <div className="font-medium">{request.contract_name}</div>         
                                          <div className="text-sm text-muted-foreground">{request.contract_symbol}</div>
                                                 {" "}
                        </div>
                                             {" "}
                      </TableCell>
                                           {" "}
                      <TableCell>
                                               {" "}
                        <code className="text-xs">{request.contract_address.slice(0, 10)}...</code>                   
                         {" "}
                      </TableCell>
                                           {" "}
                      <TableCell>
                                                <code className="text-xs">{request.owner_wallet.slice(0, 10)}...</code> 
                                           {" "}
                      </TableCell>
                                            <TableCell>{request.mint_price} G</TableCell>                     {" "}
                      <TableCell>{request.total_supply}</TableCell>                     {" "}
                      <TableCell>{formatDate(request.requested_at)}</TableCell>                     {" "}
                      <TableCell>{getStatusBadge(request.status)}</TableCell>                     {" "}
                      <TableCell>
                                               {" "}
                        {request.status === "pending" && (
                          <div className="flex gap-2">
                                                       {" "}
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => {
                                setSelectedRequest(request);
                                handleApprove(request);
                              }}
                              disabled={isWriting || isConfirming}
                              title="Approve collection"
                            >
                                                           {" "}
                              {(isWriting || isConfirming) && selectedRequest?.id === request.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <CheckCircle className="w-4 h-4" />
                              )}
                                                         {" "}
                            </Button>
                                                       {" "}
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => {
                                setRejectRequest(request);
                                setAdminNotes("");
                              }}
                              title="Reject collection"
                            >
                                                            <XCircle className="w-4 h-4" />                         
                               {" "}
                            </Button>
                                                     {" "}
                          </div>
                        )}
                                               {" "}
                        {(request.status === "approved" || request.status === "rejected") && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteRequest(request.id)}
                            className="text-destructive hover:text-destructive"
                            title="Delete this request"
                          >
                                                        <XCircle className="w-4 h-4" />                         {" "}
                          </Button>
                        )}
                                             {" "}
                      </TableCell>
                                         {" "}
                    </TableRow>
                  ))}
                                 {" "}
                </TableBody>
                             {" "}
              </Table>
            )}
                     {" "}
          </TabsContent>
                 {" "}
        </Tabs>
                {/* Rejection Dialog */}       {" "}
        <Dialog open={!!rejectRequest} onOpenChange={() => setRejectRequest(null)}>
                   {" "}
          <DialogContent>
                       {" "}
            <DialogHeader>
                            <DialogTitle>Reject Verification Request</DialogTitle>           {" "}
            </DialogHeader>
                       {" "}
            <div className="space-y-4">
                           {" "}
              <div>
                               {" "}
                <p className="text-sm text-muted-foreground mb-2">
                                    Collection: <strong>{rejectRequest?.contract_name}</strong>               {" "}
                </p>
                               {" "}
                <p className="text-sm text-muted-foreground">
                                    Please provide a reason for rejection:                {" "}
                </p>
                             {" "}
              </div>
                           {" "}
              <Textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Enter reason for rejection..."
                rows={4}
              />
                           {" "}
              <div className="flex gap-2 justify-end">
                               {" "}
                <Button variant="outline" onClick={() => setRejectRequest(null)}>
                                    Cancel                {" "}
                </Button>
                               {" "}
                <Button
                  variant="destructive"
                  onClick={() => {
                    if (rejectRequest) {
                      handleStatusUpdate(rejectRequest.id, "rejected");
                      setRejectRequest(null);
                    }
                  }}
                  disabled={!adminNotes.trim() || updateStatusMutation.isPending}
                >
                                   {" "}
                  {updateStatusMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Reject Request"}   
                             {" "}
                </Button>
                             {" "}
              </div>
                         {" "}
            </div>
                     {" "}
          </DialogContent>
                 {" "}
        </Dialog>
             {" "}
      </CardContent>
         {" "}
    </Card>
  );
}
