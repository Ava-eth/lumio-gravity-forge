import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { ShoppingCart, X } from "lucide-react";
import gravityLogo from "@/assets/gravity-logo.png";

interface SweepBarProps {
  listedItems: Array<{
    tokenId: string;
    price: number;
    name?: string;
    image?: string;
  }>;
  maxSweepCount?: number;
  onSweep: (items: Array<{ tokenId: string; price: number }>) => void;
  isLoading?: boolean;
}

export function SweepBar({
  listedItems,
  maxSweepCount = 20,
  onSweep,
  isLoading = false,
}: SweepBarProps) {
  const [sweepCount, setSweepCount] = useState<number[]>([1]);
  const [isVisible, setIsVisible] = useState(true);

  // Sort by price ascending and take only available items
  const sortedItems = [...listedItems]
    .filter((item) => item.price > 0)
    .sort((a, b) => a.price - b.price);

  const maxAvailable = Math.min(sortedItems.length, maxSweepCount);
  const currentCount = Math.min(sweepCount[0], maxAvailable);
  
  // Calculate total price for selected items
  const selectedItems = sortedItems.slice(0, currentCount);
  const totalPrice = selectedItems.reduce((sum, item) => sum + item.price, 0);

  if (!isVisible || maxAvailable === 0) {
    return null;
  }

  const handleSweep = () => {
    onSweep(selectedItems);
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-lg border-t border-border shadow-2xl">
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center gap-4">
          {/* Sweep Button */}
          <Button
            onClick={handleSweep}
            disabled={isLoading || currentCount === 0}
            className="bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90 px-6 h-10 font-semibold"
          >
            <ShoppingCart className="w-4 h-4 mr-2" />
            BUY {currentCount} ITEMS FOR {totalPrice.toFixed(2)}
            <img src={gravityLogo} alt="G" className="w-4 h-4 ml-1" />
          </Button>

          {/* Sweep Slider */}
          <div className="flex-1 flex items-center gap-4 max-w-lg">
            <span className="text-sm text-muted-foreground whitespace-nowrap">
              ✨ Sweep
            </span>
            <div className="flex-1 flex items-center gap-3">
              <span className="text-sm font-medium text-foreground w-6 text-center">
                {currentCount}
              </span>
              <Slider
                value={sweepCount}
                onValueChange={setSweepCount}
                min={1}
                max={maxAvailable}
                step={1}
                className="flex-1"
              />
              <span className="text-sm font-medium text-foreground w-6 text-center">
                {maxAvailable}
              </span>
            </div>
          </div>

          {/* Close Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsVisible(false)}
            className="h-8 w-8"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
