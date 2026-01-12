import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";

interface TraitFilter {
  trait_type: string;
  value: string;
  count: number;
}

interface CollectionSidebarProps {
  filterMode: "all" | "listed" | "my";
  setFilterMode: (mode: "all" | "listed" | "my") => void;
  minPrice: string;
  setMinPrice: (price: string) => void;
  maxPrice: string;
  setMaxPrice: (price: string) => void;
  traits: TraitFilter[];
  selectedTraits: Record<string, string[]>;
  setSelectedTraits: (traits: Record<string, string[]>) => void;
  isConnected?: boolean;
}

interface CollapsibleSectionProps {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

function CollapsibleSection({ title, defaultOpen = true, children }: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-border/50 pb-4">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full py-2 text-sm font-semibold uppercase tracking-wider text-foreground hover:text-foreground/80 transition-colors"
      >
        {title}
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        )}
      </button>
      {isOpen && <div className="mt-2 space-y-2">{children}</div>}
    </div>
  );
}

export function CollectionSidebar({
  filterMode,
  setFilterMode,
  minPrice,
  setMinPrice,
  maxPrice,
  setMaxPrice,
  traits,
  selectedTraits,
  setSelectedTraits,
  isConnected,
}: CollectionSidebarProps) {
  // Group traits by trait_type
  const groupedTraits = useMemo(() => {
    const groups: Record<string, TraitFilter[]> = {};
    traits.forEach((trait) => {
      if (!groups[trait.trait_type]) {
        groups[trait.trait_type] = [];
      }
      groups[trait.trait_type].push(trait);
    });
    // Sort by count descending within each group
    Object.keys(groups).forEach((key) => {
      groups[key].sort((a, b) => b.count - a.count);
    });
    return groups;
  }, [traits]);

  const handleTraitToggle = (traitType: string, value: string) => {
    const current = selectedTraits[traitType] || [];
    const newValues = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];

    setSelectedTraits({
      ...selectedTraits,
      [traitType]: newValues,
    });
  };

  const statusOptions = [
    { value: "all", label: "All NFTs", color: "bg-yellow-500" },
    { value: "listed", label: "Only Listed", color: "bg-green-500" },
    ...(isConnected ? [{ value: "my", label: "My NFTs", color: "bg-blue-500" }] : []),
  ];

  return (
    <div className="w-56 flex-shrink-0 space-y-4">
      {/* Status Filter */}
      <CollapsibleSection title="Status">
        <div className="space-y-2">
          {statusOptions.map((option) => (
            <label
              key={option.value}
              className={cn(
                "flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors",
                filterMode === option.value
                  ? "bg-foreground/10"
                  : "hover:bg-foreground/5"
              )}
            >
              <div
                className={cn(
                  "w-2.5 h-2.5 rounded-full",
                  option.color,
                  filterMode !== option.value && "opacity-40"
                )}
              />
              <span
                className={cn(
                  "text-sm",
                  filterMode === option.value
                    ? "text-foreground font-medium"
                    : "text-muted-foreground"
                )}
              >
                {option.label}
              </span>
              <input
                type="radio"
                name="status"
                value={option.value}
                checked={filterMode === option.value}
                onChange={() => setFilterMode(option.value as "all" | "listed" | "my")}
                className="sr-only"
              />
            </label>
          ))}
        </div>
      </CollapsibleSection>

      {/* Price Filter */}
      <CollapsibleSection title="Price">
        <div className="flex items-center gap-2">
          <Input
            type="number"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="h-9 text-sm bg-card"
          />
          <Input
            type="number"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="h-9 text-sm bg-card"
          />
        </div>
      </CollapsibleSection>

      {/* Traits Filter */}
      {Object.keys(groupedTraits).length > 0 && (
        <CollapsibleSection title="Traits" defaultOpen={false}>
          <ScrollArea className="h-[400px] pr-2">
            <div className="space-y-4">
              {Object.entries(groupedTraits).map(([traitType, values]) => (
                <div key={traitType} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground capitalize">
                      {traitType}
                    </span>
                    <Badge variant="secondary" className="text-[10px] h-5 px-1.5">
                      {values.length}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    {values.slice(0, 10).map((trait) => {
                      const isSelected =
                        selectedTraits[traitType]?.includes(trait.value) || false;
                      return (
                        <label
                          key={`${traitType}-${trait.value}`}
                          className={cn(
                            "flex items-center gap-2 p-1.5 rounded cursor-pointer text-xs transition-colors",
                            isSelected
                              ? "bg-foreground/10"
                              : "hover:bg-foreground/5"
                          )}
                        >
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() =>
                              handleTraitToggle(traitType, trait.value)
                            }
                            className="w-3.5 h-3.5"
                          />
                          <span className="flex-1 truncate text-foreground">
                            {trait.value}
                          </span>
                          <span className="text-muted-foreground">
                            {trait.count}
                          </span>
                        </label>
                      );
                    })}
                    {values.length > 10 && (
                      <p className="text-[10px] text-muted-foreground pl-6">
                        +{values.length - 10} more
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CollapsibleSection>
      )}
    </div>
  );
}
