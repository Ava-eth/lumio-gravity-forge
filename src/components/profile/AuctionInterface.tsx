import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Gavel, Clock, TrendingUp } from 'lucide-react';

export function AuctionInterface() {
  const [activeAuctions, setActiveAuctions] = useState([]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Gavel className="w-6 h-6 text-primary" />
        <h2 className="text-2xl font-bold">Auction Management</h2>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-primary">0</div>
            <div className="text-sm text-muted-foreground">Active Auctions</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-primary">0</div>
            <div className="text-sm text-muted-foreground">Total Bids</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-primary">0G</div>
            <div className="text-sm text-muted-foreground">Highest Bid</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Active Auctions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Gavel className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">No active auctions</p>
            <Button variant="outline">
              <TrendingUp className="w-4 h-4 mr-2" />
              Create Auction
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}