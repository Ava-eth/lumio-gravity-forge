import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useERC20Token } from '@/hooks/useERC20Token';
import { Loader2, Vote, FileText } from 'lucide-react';
import { toast } from 'sonner';

interface TokenGovernancePanelProps {
  tokenAddress: `0x${string}`;
}

export function TokenGovernancePanel({ tokenAddress }: TokenGovernancePanelProps) {
  const [description, setDescription] = useState('');
  const [proposalId, setProposalId] = useState('');
  const [voteSupport, setVoteSupport] = useState<boolean>(true);
  
  const { createProposal, vote, executeProposal, isPending, isConfirming } = useERC20Token(tokenAddress);

  const handleCreateProposal = async () => {
    if (!description) {
      toast.error('Please enter a proposal description');
      return;
    }

    await createProposal(description);
    setDescription('');
  };

  const handleVote = async () => {
    if (!proposalId) {
      toast.error('Please enter a proposal ID');
      return;
    }

    await vote(parseInt(proposalId), voteSupport);
  };

  const handleExecute = async () => {
    if (!proposalId) {
      toast.error('Please enter a proposal ID');
      return;
    }

    await executeProposal(parseInt(proposalId));
  };

  const isLoading = isPending || isConfirming;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Create Proposal
          </CardTitle>
          <CardDescription>
            Create a governance proposal for token holders to vote on
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="description">Proposal Description</Label>
            <Textarea
              id="description"
              placeholder="Describe your proposal..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isLoading}
              rows={4}
            />
          </div>

          <Button
            onClick={handleCreateProposal}
            disabled={isLoading}
            className="w-full"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating Proposal...
              </>
            ) : (
              <>
                <FileText className="mr-2 h-4 w-4" />
                Create Proposal
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Vote className="h-5 w-5" />
            Vote on Proposal
          </CardTitle>
          <CardDescription>
            Cast your vote on an active proposal
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="proposalId">Proposal ID</Label>
            <Input
              id="proposalId"
              type="number"
              placeholder="1"
              value={proposalId}
              onChange={(e) => setProposalId(e.target.value)}
              disabled={isLoading}
            />
          </div>

          <div className="flex gap-2">
            <Button
              onClick={() => {
                setVoteSupport(true);
                handleVote();
              }}
              disabled={isLoading}
              variant="default"
              className="flex-1"
            >
              {isLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                'Vote For'
              )}
            </Button>
            <Button
              onClick={() => {
                setVoteSupport(false);
                handleVote();
              }}
              disabled={isLoading}
              variant="destructive"
              className="flex-1"
            >
              {isLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                'Vote Against'
              )}
            </Button>
          </div>

          <Button
            onClick={handleExecute}
            disabled={isLoading}
            variant="outline"
            className="w-full"
          >
            Execute Proposal
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
