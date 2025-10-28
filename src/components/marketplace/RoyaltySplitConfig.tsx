import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useMarketplace } from '@/hooks/useMarketplace';
import { Plus, Trash2, Users } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface RoyaltySplitConfigProps {
  collectionAddress: string;
  tokenId: bigint;
}

interface Recipient {
  address: string;
  share: string; // basis points (10000 = 100%)
}

export function RoyaltySplitConfig({ collectionAddress, tokenId }: RoyaltySplitConfigProps) {
  const { configureRoyaltySplit } = useMarketplace();
  const { toast } = useToast();
  const [recipients, setRecipients] = useState<Recipient[]>([
    { address: '', share: '' }
  ]);

  const addRecipient = () => {
    setRecipients([...recipients, { address: '', share: '' }]);
  };

  const removeRecipient = (index: number) => {
    setRecipients(recipients.filter((_, i) => i !== index));
  };

  const updateRecipient = (index: number, field: 'address' | 'share', value: string) => {
    const updated = [...recipients];
    updated[index][field] = value;
    setRecipients(updated);
  };

  const handleSubmit = async () => {
    // Validate
    const totalShare = recipients.reduce((sum, r) => sum + Number(r.share || 0), 0);
    if (totalShare !== 10000) {
      toast({
        title: "Invalid Shares",
        description: "Total shares must equal 10000 (100%)",
        variant: "destructive",
      });
      return;
    }

    const hasInvalidAddress = recipients.some(r => !r.address || r.address.length !== 42);
    if (hasInvalidAddress) {
      toast({
        title: "Invalid Address",
        description: "All recipient addresses must be valid",
        variant: "destructive",
      });
      return;
    }

    const addresses = recipients.map(r => r.address);
    const shares = recipients.map(r => BigInt(r.share));

    await configureRoyaltySplit(collectionAddress, tokenId, addresses, shares);
  };

  const totalShare = recipients.reduce((sum, r) => sum + Number(r.share || 0), 0);
  const percentageDisplay = (totalShare / 100).toFixed(2);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="w-5 h-5" />
          Configure Royalty Split
        </CardTitle>
        <CardDescription>
          Split royalty payments between multiple creators. Total must equal 10000 (100%).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {recipients.map((recipient, index) => (
          <div key={index} className="flex gap-2 items-end">
            <div className="flex-1 space-y-2">
              <Label htmlFor={`address-${index}`}>Address</Label>
              <Input
                id={`address-${index}`}
                placeholder="0x..."
                value={recipient.address}
                onChange={(e) => updateRecipient(index, 'address', e.target.value)}
              />
            </div>
            <div className="w-32 space-y-2">
              <Label htmlFor={`share-${index}`}>Share (BP)</Label>
              <Input
                id={`share-${index}`}
                type="number"
                placeholder="5000"
                value={recipient.share}
                onChange={(e) => updateRecipient(index, 'share', e.target.value)}
                min="0"
                max="10000"
              />
            </div>
            {recipients.length > 1 && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => removeRecipient(index)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        ))}

        <div className="flex items-center justify-between pt-2">
          <Button variant="outline" size="sm" onClick={addRecipient}>
            <Plus className="w-4 h-4 mr-2" />
            Add Recipient
          </Button>
          <div className="text-sm">
            Total: <span className={totalShare === 10000 ? 'text-green-600' : 'text-destructive'}>
              {totalShare} BP ({percentageDisplay}%)
            </span>
          </div>
        </div>

        <Button 
          className="w-full" 
          onClick={handleSubmit}
          disabled={totalShare !== 10000}
        >
          Configure Royalty Split
        </Button>
      </CardContent>
    </Card>
  );
}
