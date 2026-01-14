import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { ShoppingCart, Loader2, Zap } from "lucide-react";
import gravityLogo from "@/assets/gravity-logo.png";

export interface SweepItem {
  tokenId: string;
  price: number;
  name?: string;
  image?: string;
  // Marketplace source info for buying
  isLumioListing?: boolean;
  listId?: number | null; // For Open Market listings
  collectionAddress?: string;
  marketplaceContract?: string; // For Open Market V1/V2 detection
}

interface SweepBarProps {
  listedItems: SweepItem[];
  maxSweepCount?: number;
  onSweep: (items: SweepItem[]) => Promise<void>;
  onBuyFloor?: () => Promise<void>;
  floorPrice?: number;
  isLoading?: boolean;
}

export function SweepBar({
  listedItems,
  maxSweepCount = 20,
  onSweep,
  onBuyFloor,
  floorPrice,
  isLoading = false,
}: SweepBarProps) {
  const [sweepCount, setSweepCount] = useState<number[]>([1]);
  const [isSweeping, setIsSweeping] = useState(false);
  const [isBuyingFloor, setIsBuyingFloor] = useState(false);

  // Sort by price ascending and take only available items
  const sortedItems = [...listedItems]
    .filter((item) => item.price > 0)
    .sort((a, b) => a.price - b.price);

  const maxAvailable = Math.min(sortedItems.length, maxSweepCount);
  const currentCount = Math.min(sweepCount[0], maxAvailable);
  
  // Calculate total price for selected items
  const selectedItems = sortedItems.slice(0, currentCount);
  const totalPrice = selectedItems.reduce((sum, item) => sum + item.price, 0);

  // Reset sweepCount when max changes
  useEffect(() => {
    if (sweepCount[0] > maxAvailable) {
      setSweepCount([Math.max(1, maxAvailable)]);
    }
  }, [maxAvailable, sweepCount]);

  if (maxAvailable === 0) {
    return null;
  }

  const handleSweep = async () => {
    setIsSweeping(true);
    try {
      await onSweep(selectedItems);
    } finally {
      setIsSweeping(false);
    }
  };

  const handleBuyFloor = async () => {
    if (!onBuyFloor) return;
    setIsBuyingFloor(true);
    try {
      await onBuyFloor();
    } finally {
      setIsBuyingFloor(false);
    }
  };

  const isButtonDisabled = isLoading || isSweeping || isBuyingFloor || currentCount === 0;

  return (
    <div className="fixed bottom-12 left-0 right-0 z-50 bg-card/95 backdrop-blur-lg border-t border-border shadow-2xl">
      <div className="px-2 sm:px-4 lg:px-8 py-2 sm:py-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-4">
          {/* Buy Floor Button */}
          {onBuyFloor && floorPrice && floorPrice > 0 && (
            <Button
              onClick={handleBuyFloor}
              disabled={isButtonDisabled}
              variant="outline"
              className="border-primary/50 hover:bg-primary/10 px-3 sm:px-4 h-9 sm:h-10 font-semibold text-xs sm:text-sm"
            >
              {isBuyingFloor ? (
                <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2 animate-spin" />
              ) : (
                <Zap className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2 text-primary" />
              )}
              <span className="hidden xs:inline">BUY FLOOR </span>
              <span className="xs:hidden">FLOOR </span>
              {floorPrice.toFixed(2)}
              <img src={gravityLogo} alt="G" className="w-3 h-3 sm:w-4 sm:h-4 ml-1" />
            </Button>
          )}

          {/* Sweep Button */}
          <Button
            onClick={handleSweep}
            disabled={isButtonDisabled}
            className="bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90 px-3 sm:px-6 h-9 sm:h-10 font-semibold text-xs sm:text-sm"
          >
            {isSweeping ? (
              <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2 animate-spin" />
            ) : (
              <ShoppingCart className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
            )}
            <span className="hidden xs:inline">BUY {currentCount} ITEMS FOR </span>
            <span className="xs:hidden">BUY {currentCount} FOR </span>
            {totalPrice.toFixed(2)}
            <img src={gravityLogo} alt="G" className="w-3 h-3 sm:w-4 sm:h-4 ml-1" />
          </Button>

          {/* Sweep Slider */}
          <div className="flex-1 flex items-center gap-2 sm:gap-4 max-w-full sm:max-w-lg">
            <span className="text-xs sm:text-sm text-muted-foreground whitespace-nowrap">
              ✨ <span className="hidden xs:inline">Sweep</span>
            </span>
            <div className="flex-1 flex items-center gap-2 sm:gap-3">
              <span className="text-xs sm:text-sm font-medium text-foreground w-4 sm:w-6 text-center">
                {currentCount}
              </span>
              <Slider
                value={sweepCount}
                onValueChange={setSweepCount}
                min={1}
                max={maxAvailable}
                step={1}
                className="flex-1"
                disabled={isSweeping}
              />
              <span className="text-sm font-medium text-foreground w-6 text-center">
                {maxAvailable}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
