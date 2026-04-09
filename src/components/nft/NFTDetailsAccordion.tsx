import { useState } from "react";
import { ChevronDown, Layers, DollarSign, Info, Grid3X3, Hash } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatGAmount } from "@/hooks/useGTokenPrice";
import gravityLogo from "@/assets/gravity-logo.png";
import { useCollectionChain } from "@/hooks/useCollectionChain";

interface Trait {
  trait_type: string;
  value: string | number;
  count?: number;
  percentage?: number;
  floor_price?: number;
  top_offer?: number;
}

interface NFTDetailsAccordionProps {
  traits?: Trait[];
  description?: string;
  collectionAddress?: string;
  tokenId?: string;
  collectionName?: string;
  totalSupply?: number;
}

interface AccordionItemProps {
  title: string;
  icon: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

function AccordionItem({ title, icon, defaultOpen = false, children }: AccordionItemProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-border">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-4 hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          {icon}
          <span className="font-medium">{title}</span>
        </div>
        <ChevronDown className={cn(
          "w-5 h-5 text-muted-foreground transition-transform duration-200",
          isOpen && "rotate-180"
        )} />
      </button>
      {isOpen && (
        <div className="px-4 pb-4">
          {children}
        </div>
      )}
    </div>
  );
}

export function NFTDetailsAccordion({
  traits = [],
  description,
  collectionAddress,
  tokenId,
  collectionName,
  totalSupply,
}: NFTDetailsAccordionProps) {
  const { getAddressUrl } = useCollectionChain(collectionAddress);
  return (
    <div className="border border-border rounded-lg overflow-hidden bg-transparent">
      {/* Traits Section */}
      {traits.length > 0 && (
        <AccordionItem
          title={`Traits`}
          icon={<Layers className="w-5 h-5 text-muted-foreground" />}
          defaultOpen={true}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground uppercase tracking-wider mb-2">
              <span>TRAITS {traits.length}</span>
            </div>
            
            {/* Traits Table */}
            <div className="overflow-hidden rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left p-3 font-medium text-muted-foreground text-xs uppercase">Attribute</th>
                    <th className="text-left p-3 font-medium text-muted-foreground text-xs uppercase">Trait</th>
                    <th className="text-right p-3 font-medium text-muted-foreground text-xs uppercase">Count / %</th>
                    <th className="text-right p-3 font-medium text-muted-foreground text-xs uppercase">Floor</th>
                  </tr>
                </thead>
                <tbody>
                  {traits.map((trait, idx) => (
                    <tr key={idx} className="border-t border-border hover:bg-muted/30 transition-colors">
                      <td className="p-3 text-muted-foreground">{trait.trait_type}</td>
                      <td className="p-3 font-medium">{trait.value}</td>
                      <td className="p-3 text-right">
                        {trait.count && trait.percentage ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span>{trait.count.toLocaleString()}</span>
                            <span className="text-xs text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                              {trait.percentage}%
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {trait.floor_price ? formatGAmount(trait.floor_price) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </AccordionItem>
      )}

      {/* Price History Section - Placeholder */}
      <AccordionItem
        title="Price history"
        icon={<DollarSign className="w-5 h-5 text-muted-foreground" />}
      >
        <div className="text-center py-6 text-muted-foreground text-sm">
          Price history chart coming soon
        </div>
      </AccordionItem>

      {/* About Section */}
      {(description || collectionName) && (
        <AccordionItem
          title="About"
          icon={<Info className="w-5 h-5 text-muted-foreground" />}
        >
          <div className="space-y-3">
            {collectionName && (
              <h4 className="font-medium">{collectionName}</h4>
            )}
            {description && (
              <p className="text-sm text-muted-foreground leading-relaxed">
                {description}
              </p>
            )}
          </div>
        </AccordionItem>
      )}

      {/* Blockchain Details Section */}
      <AccordionItem
        title="Blockchain details"
        icon={<Hash className="w-5 h-5 text-muted-foreground" />}
      >
        <div className="space-y-2 text-sm">
          <div className="flex justify-between py-2">
            <span className="text-muted-foreground">Contract Address</span>
            <a
              href={getAddressUrl(collectionAddress || '')}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-primary hover:underline"
            >
              {collectionAddress?.slice(0, 6)}...{collectionAddress?.slice(-4)}
            </a>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-muted-foreground">Token ID</span>
            <span className="font-mono">{tokenId}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-muted-foreground">Token Standard</span>
            <span>ERC-721</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-muted-foreground">Chain</span>
            <span className="flex items-center gap-1.5">
              <img src={gravityLogo} alt="Gravity" className="w-4 h-4 rounded-full" />
              Gravity
            </span>
          </div>
        </div>
      </AccordionItem>

      {/* More from this collection - Placeholder */}
      <AccordionItem
        title="More from this collection"
        icon={<Grid3X3 className="w-5 h-5 text-muted-foreground" />}
      >
        <div className="text-center py-6 text-muted-foreground text-sm">
          Browse more NFTs from this collection on the collection page
        </div>
      </AccordionItem>
    </div>
  );
}
