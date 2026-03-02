import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import {
  Rocket,
  Users,
  Shield,
  Zap,
  Target,
  Heart,
  Code,
  Coins,
  Globe,
  Info,
  AlertTriangle,
  CheckCircle,
  AlertCircle,
  Terminal,
  BookOpen,
  Key,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import 'react-quill/dist/quill.snow.css';

// Icon mapping
const iconMap: Record<string, any> = {
  Shield,
  Users,
  Zap,
  Heart,
  Rocket,
  Globe,
  Target,
  Code,
  Coins,
};

/* ── Static Developer API section (not CMS-driven) ── */
const DEVELOPER_SECTION_ID = "developer-api";
const DEVELOPER_SECTION_LABEL = "Developer API";

const renderDeveloperSection = () => (
  <div className="space-y-8">
    <div className="flex items-center gap-3 mb-4">
      <Terminal className="w-8 h-8 text-primary" />
      <h2 className="text-3xl font-bold">Developer API</h2>
    </div>

    <p className="text-muted-foreground text-sm max-w-2xl">
      Build on top of Lumio&apos;s marketplace intelligence layer. The API gives you a clean integration surface —
      configure your own contracts, wallets, and UI while leveraging our AI-powered marketplace engine on Gravity Chain.
    </p>

    {/* Overview */}
    <Card className="rounded-xl border-primary/20">
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-semibold">Overview</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          The Lumio API exposes two operational modes through a single chat endpoint. All responses are JSON.
          In <strong>agent</strong> mode, the AI returns executable action blocks that you can map to your own
          on-chain contract calls.
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-green-50 border border-green-200">
            <p className="text-sm font-semibold text-green-700">Support Mode — Free</p>
            <p className="text-xs text-green-600 mt-1">Guidance, diagnostics, how-to. No actions emitted. Unlimited usage.</p>
          </div>
          <div className="p-3 rounded-lg bg-orange-50 border border-orange-200">
            <p className="text-sm font-semibold text-orange-700">Agent Mode — 1 credit/message</p>
            <p className="text-xs text-orange-600 mt-1">Full execution: marketplace, launchpad &amp; token operations. Requires holding 100 LUMI.</p>
          </div>
        </div>
      </CardContent>
    </Card>

    {/* Authentication */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Key className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-semibold">Authentication</h3>
        </div>
        <p className="text-sm text-muted-foreground">Generate an API key from the Lumio AI Developer sidebar. Include it in every request.</p>
        <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
          <pre className="text-sm text-green-400 font-mono whitespace-pre">{`Authorization: Bearer lm_sk_your_key_here
Content-Type: application/json`}</pre>
        </div>
      </CardContent>
    </Card>

    {/* Chat Endpoint */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded">POST</span>
          <code className="text-sm font-mono text-foreground">/functions/v1/lumio-ai-chat</code>
        </div>
        <p className="text-sm text-muted-foreground">
          Send a conversational message. In agent mode, the response may include executable action blocks alongside the AI reply.
        </p>
        <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
          <pre className="text-sm text-green-400 font-mono whitespace-pre">{`// Request
{
  "messages": [
    { "role": "user", "content": "Deploy a token called DEMO" }
  ],
  "mode": "agent",
  "wallet_address": "0xYourWallet"
}

// Response
{
  "reply": "I'll deploy DEMO for you...",
  "actions": [
    {
      "type": "create_token",
      "label": "Deploy DEMO Token",
      "params": {
        "name": "DEMO",
        "symbol": "DEMO",
        "initialSupply": "1000000",
        "features": { "mintable": true, "burnable": true }
      }
    }
  ]
}`}</pre>
        </div>
      </CardContent>
    </Card>

    {/* Action Types */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-4">
        <h3 className="text-xl font-semibold">Supported Action Types</h3>
        <p className="text-sm text-muted-foreground">
          Each action has a <code className="bg-muted px-1.5 py-0.5 rounded text-xs">type</code>, 
          <code className="bg-muted px-1.5 py-0.5 rounded text-xs">params</code>, and optional 
          <code className="bg-muted px-1.5 py-0.5 rounded text-xs">estimatedCost</code>. 
          Map these to contract calls on your side.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-sm font-semibold">Marketplace</p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
              <li><code className="text-primary">list_nft</code> — List an NFT for sale</li>
              <li><code className="text-primary">buy_nft</code> — Purchase a listed NFT</li>
              <li><code className="text-primary">make_offer</code> — Make an offer</li>
              <li><code className="text-primary">accept_offer</code> — Accept an offer</li>
              <li><code className="text-primary">create_auction</code> — Start an auction</li>
              <li><code className="text-primary">place_bid</code> — Bid on an auction</li>
              <li><code className="text-primary">make_collection_offer</code> — Collection-wide offer</li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold">Launchpad</p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
              <li><code className="text-primary">create_token</code> — Deploy ERC-20 token</li>
              <li><code className="text-primary">create_presale</code> — Create a presale</li>
              <li><code className="text-primary">contribute_presale</code> — Contribute to presale</li>
            </ul>
            <p className="text-sm font-semibold mt-3">Open Market</p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
              <li><code className="text-primary">open_market_list</code> — List external NFT</li>
              <li><code className="text-primary">open_market_buy</code> — Buy external NFT</li>
              <li><code className="text-primary">open_market_offer</code> — Offer on external NFT</li>
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>

    {/* Integration Flow */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-3">
        <h3 className="text-xl font-semibold">Integration Flow</h3>
        <p className="text-sm text-muted-foreground mb-2">How to build a custom frontend on top of the API:</p>
        <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
          <li>Send a user prompt in <code className="bg-muted px-1 rounded text-xs">agent</code> mode</li>
          <li>Parse the <code className="bg-muted px-1 rounded text-xs">actions[]</code> array in the response</li>
          <li>Present each action to the user for confirmation</li>
          <li>Map the action <code className="bg-muted px-1 rounded text-xs">type</code> and <code className="bg-muted px-1 rounded text-xs">params</code> to a contract call using your wallet/signer</li>
          <li>Execute the on-chain transaction</li>
          <li>Send a follow-up message with the tx hash for automatic conversation continuation</li>
        </ol>
      </CardContent>
    </Card>

    {/* Credits & Rate Limits */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-3">
        <h3 className="text-xl font-semibold">Credits & Rate Limits</h3>
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>LUMI credits are <strong>not purchasable</strong> — they are earned daily based on your Lumio token holdings.</p>
          <p>Free beta users receive 5 credits per day. Agent mode costs 1 credit per message; support mode is free.</p>
          <p>API rate limit: <strong>60 requests/minute</strong> per key.</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
          <div className="p-2 rounded bg-muted text-center">
            <p className="text-xs text-muted-foreground">429</p>
            <p className="text-[11px] text-muted-foreground/70">Rate limited</p>
          </div>
          <div className="p-2 rounded bg-muted text-center">
            <p className="text-xs text-muted-foreground">401</p>
            <p className="text-[11px] text-muted-foreground/70">Bad API key</p>
          </div>
          <div className="p-2 rounded bg-muted text-center">
            <p className="text-xs text-muted-foreground">402</p>
            <p className="text-[11px] text-muted-foreground/70">No credits</p>
          </div>
          <div className="p-2 rounded bg-muted text-center">
            <p className="text-xs text-muted-foreground">403</p>
            <p className="text-[11px] text-muted-foreground/70">Insufficient LUMI</p>
          </div>
        </div>
      </CardContent>
    </Card>

    {/* Chain Info */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-3">
        <h3 className="text-xl font-semibold">Network</h3>
        <p className="text-sm text-muted-foreground">
          All on-chain operations target <strong>Gravity Chain</strong> (chainId 1625). Configure your integration with:
        </p>
        <div className="space-y-1.5 text-sm text-muted-foreground font-mono">
          <p>RPC: <span className="text-foreground">https://rpc.gravity.xyz</span></p>
          <p>Explorer: <span className="text-foreground">https://explorer.gravity.xyz</span></p>
          <p>API Docs: <span className="text-foreground">https://explorer.gravity.xyz/api-docs</span></p>
        </div>
      </CardContent>
    </Card>

    <p className="text-xs text-muted-foreground/50 text-center pt-4">
      For questions or partnership inquiries, reach out via the Lumio community channels.
    </p>
  </div>
);

const About = () => {
  const { section } = useParams<{ section?: string }>();
  const navigate = useNavigate();
  const [sections, setSections] = useState<any[]>([]);
  const [activeSection, setActiveSection] = useState("");
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ image_url: "", alt_text: "" });

  useEffect(() => {
    fetchContent();

    // Subscribe to real-time updates
    const channel = supabase
      .channel("about-us-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "about_us_content",
        },
        () => {
          fetchContent();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Update active section when URL parameter changes
  useEffect(() => {
    if (section === DEVELOPER_SECTION_ID) {
      setActiveSection(DEVELOPER_SECTION_ID);
      return;
    }
    if (section && sections.length > 0) {
      const matchingSection = sections.find(s => s.section_id === section);
      if (matchingSection) {
        setActiveSection(section);
      }
    }
  }, [section, sections]);

  const fetchContent = async () => {
    try {
      const { data, error } = await supabase
        .from("about_us_content")
        .select("*")
        .eq("is_active", true)
        .order("section_order");

      if (error) throw error;

      const bannerSection = data?.find((s) => s.section_id === "banner");
      const contentSections = data?.filter((s) => s.section_id !== "banner") || [];

      if (bannerSection && typeof bannerSection.content === "object") {
        const contentObj = bannerSection.content as any;
        // Handle block-based banner
        const contentBlocks = contentObj?.blocks;
        if (contentBlocks && Array.isArray(contentBlocks)) {
          const imageBlock = contentBlocks.find((b: any) => b.type === "image");
          if (imageBlock) {
            setBanner({ image_url: imageBlock.content.url, alt_text: imageBlock.content.alt });
          }
        } else {
          setBanner(contentObj as { image_url: string; alt_text: string });
        }
      }

      setSections(contentSections);

      // Set active section based on URL parameter or default to first section
      if (section) {
        const matchingSection = contentSections.find(s => s.section_id === section);
        if (matchingSection) {
          setActiveSection(section);
        } else if (contentSections.length > 0) {
          // If section in URL doesn't exist, redirect to first section
          navigate(`/about/${contentSections[0].section_id}`, { replace: true });
        }
      } else if (contentSections.length > 0) {
        // If no section in URL, redirect to first section
        navigate(`/about/${contentSections[0].section_id}`, { replace: true });
      }
    } catch (error) {
      console.error("Error fetching content:", error);
    } finally {
      setLoading(false);
    }
  };

  const getContainerStyles = (type: string) => {
    switch (type) {
      case "info":
        return {
          bg: "bg-blue-50",
          border: "border-blue-300",
          icon: <Info className="w-5 h-5 text-blue-600" />,
          textColor: "text-blue-900",
        };
      case "warning":
        return {
          bg: "bg-yellow-50",
          border: "border-yellow-300",
          icon: <AlertTriangle className="w-5 h-5 text-yellow-600" />,
          textColor: "text-yellow-900",
        };
      case "success":
        return {
          bg: "bg-green-50",
          border: "border-green-300",
          icon: <CheckCircle className="w-5 h-5 text-green-600" />,
          textColor: "text-green-900",
        };
      case "error":
        return {
          bg: "bg-red-50",
          border: "border-red-300",
          icon: <AlertCircle className="w-5 h-5 text-red-600" />,
          textColor: "text-red-900",
        };
      default:
        return {
          bg: "bg-gray-50",
          border: "border-gray-300",
          icon: <Info className="w-5 h-5 text-gray-600" />,
          textColor: "text-gray-900",
        };
    }
  };

  const renderBlock = (block: any, index: number) => {
    switch (block.type) {
      case "text":
        const textAlign =
          block.content.text_align === "center"
            ? "text-center"
            : block.content.text_align === "right"
              ? "text-right"
              : "text-left";
        return (
          <div key={block.id || index} className={`space-y-4 ${textAlign}`}>
            {block.content.title && (
              <h3 className={`${block.content.title_size || "text-2xl"} font-bold text-gray-900`}>{block.content.title}</h3>
            )}
            {block.content.text && (
              <div
                className="bg-white ql-editor [&_*]:text-gray-900 [&_p]:text-gray-900 [&_h1]:text-gray-900 [&_h2]:text-gray-900 [&_h3]:text-gray-900 [&_h4]:text-gray-900 [&_strong]:text-gray-900 [&_em]:text-gray-900 [&_a]:text-blue-600 [&_a]:underline [&_li]:text-gray-900 [&_blockquote]:text-gray-900 [&_code]:bg-gray-900 [&_code]:text-gray-100 [&_code]:px-2 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-sm [&_pre]:bg-gray-900 [&_pre]:text-gray-100 [&_pre]:p-4 [&_pre]:rounded [&_pre]:overflow-x-auto [&_pre_code]:bg-transparent [&_pre_code]:p-0"
                dangerouslySetInnerHTML={{ __html: block.content.text }}
              />
            )}
          </div>
        );

      case "image":
        return (
          <div key={block.id || index} className="my-6">
            <img
              src={block.content.url}
              alt={block.content.alt || ""}
              className="w-full rounded-lg max-h-[500px] object-cover shadow-sm"
            />
            {block.content.caption && (
              <p className="text-sm text-gray-600 text-center mt-2 italic">{block.content.caption}</p>
            )}
          </div>
        );

      case "container":
        const styles = getContainerStyles(block.content.type);
        return (
          <div key={block.id || index} className={`${styles.bg} ${styles.border} border-l-4 rounded p-4 flex gap-3 items-start my-6`}>
            <div className="flex-shrink-0 mt-0.5">
              {styles.icon}
            </div>
            <div className={`text-sm flex-1 ${styles.textColor}`}>
              {block.content.content}
            </div>
          </div>
        );

      case "code":
        return (
          <div key={block.id || index} className="my-6">
            <div className="rounded overflow-hidden">
              <pre className="bg-gray-900 text-gray-100 p-4 overflow-x-auto">
                <code className="text-sm font-mono">{block.content.code}</code>
              </pre>
            </div>
          </div>
        );

      case "quote":
        return (
          <div key={block.id || index} className="border-l-4 border-gray-300 bg-gray-50 pl-6 py-4 my-6 italic">
            <p className="text-base text-gray-900">{block.content.text}</p>
            {block.content.author && (
              <p className="text-sm text-gray-700 mt-2 not-italic">— {block.content.author}</p>
            )}
          </div>
        );

      case "divider":
        return <hr key={block.id || index} className="my-12 border-t-2 border-border/50" />;

      case "emoji":
        return (
          <div key={block.id || index} className="text-7xl text-center my-10 animate-in fade-in duration-300">
            {block.content.emoji || "😀"}
          </div>
        );

      default:
        return null;
    }
  };

  const renderSection = (section: any) => {
    const content = section.content || {};

    // NEW: Check if content has blocks (new format)
    if (content.blocks && Array.isArray(content.blocks)) {
      return (
        <section className="space-y-6">
          {content.blocks
            .sort((a: any, b: any) => a.order - b.order)
            .map((block: any, index: number) => renderBlock(block, index))}
        </section>
      );
    }

    // OLD FORMAT: Keep existing rendering logic for backward compatibility
    const Icon = content.icon ? iconMap[content.icon] : null;
    const titleSize = `text-${content.title_size || "3xl"}`;
    const contentSize = `text-${content.content_size || "base"}`;
    const textAlign =
      content.text_align === "center" ? "text-center" : content.text_align === "right" ? "text-right" : "text-left";

    // FAQ Section
    if (content.faqs) {
      return (
        <section className="space-y-8">
          <h2 className={`${titleSize} font-bold ${textAlign}`}>{content.title}</h2>
          <Accordion type="single" collapsible className="w-full max-w-2xl mx-auto">
            {content.faqs.map((faq: any, i: number) => (
              <AccordionItem key={i} value={`item-${i}`}>
                <AccordionTrigger>{faq.question}</AccordionTrigger>
                <AccordionContent>{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      );
    }

    // Cards Section
    if (content.cards) {
      return (
        <section className="space-y-10">
          <h2 className={`${titleSize} font-bold ${textAlign}`}>{content.title}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {content.cards.map((item: any, i: number) => {
              const CardIcon = iconMap[item.icon];
              return (
                <Card key={i} className="rounded-xl hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="p-3 bg-primary/10 rounded-lg w-fit mb-4">
                      {CardIcon && <CardIcon className="w-6 h-6 text-primary" />}
                    </div>
                    <h3 className="text-xl font-semibold mb-2">{item.title}</h3>
                    <p className="text-muted-foreground text-sm">{item.description}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      );
    }

    // Subsections
    if (content.subsections) {
      return (
        <section className="space-y-6">
          {Icon && (
            <div className="flex items-center gap-3 mb-4">
              <Icon className="w-8 h-8 text-primary" />
              <h2 className={`${titleSize} font-bold`}>{content.title}</h2>
            </div>
          )}
          {!Icon && <h2 className={`${titleSize} font-bold ${textAlign}`}>{content.title}</h2>}

          {content.content && (
            <div
              className={`${contentSize} text-${content.content_color || "foreground"} max-w-2xl ${textAlign === "text-center" ? "mx-auto" : ""} [&_ul]:list-disc [&_ul]:ml-6 [&_ol]:list-decimal [&_ol]:ml-6 [&_li]:mb-1`}
              dangerouslySetInnerHTML={{ __html: content.content }}
            />
          )}

          <div className="grid gap-8">
            {content.subsections.map((sub: any, i: number) => (
              <div key={i}>
                <h3 className={`text-${sub.title_size || "xl"} font-semibold mb-3`}>{sub.title}</h3>
                <ul className="list-disc list-inside text-muted-foreground space-y-1">
                  {sub.items?.map((item: string, j: number) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      );
    }

    // Card with Items
    if (content.card) {
      return (
        <section className="space-y-8">
          {Icon && (
            <div className="flex items-center gap-3">
              <Icon className="w-8 h-8 text-primary" />
              <h2 className={`${titleSize} font-bold`}>{content.title}</h2>
            </div>
          )}
          {!Icon && <h2 className={`${titleSize} font-bold ${textAlign}`}>{content.title}</h2>}

          {content.content && (
            <div
              className={`${contentSize} text-${content.content_color || "foreground"} max-w-2xl ${textAlign === "text-center" ? "mx-auto" : ""} [&_ul]:list-disc [&_ul]:ml-6 [&_ol]:list-decimal [&_ol]:ml-6 [&_li]:mb-1`}
              dangerouslySetInnerHTML={{ __html: content.content }}
            />
          )}

          <Card className="rounded-xl border-primary/20">
            <CardContent className="p-6 space-y-3">
              <h3 className={`font-semibold text-${content.card.title_size || "xl"}`}>{content.card.title}</h3>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                {content.card.items?.map((item: string, i: number) => (
                  <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      );
    }

    // Items List
    if (content.items) {
      return (
        <section className="space-y-8">
          {Icon && (
            <div className="flex items-center gap-3">
              <Icon className="w-8 h-8 text-primary" />
              <h2 className={`${titleSize} font-bold`}>{content.title}</h2>
            </div>
          )}
          {!Icon && <h2 className={`${titleSize} font-bold ${textAlign}`}>{content.title}</h2>}

          {content.content && (
            <div
              className={`${contentSize} text-${content.content_color || "foreground"} max-w-2xl ${textAlign === "text-center" ? "mx-auto" : ""} [&_ul]:list-disc [&_ul]:ml-6 [&_ol]:list-decimal [&_ol]:ml-6 [&_li]:mb-1`}
              dangerouslySetInnerHTML={{ __html: content.content }}
            />
          )}

          <ul className="list-disc list-inside text-muted-foreground space-y-1">
            {content.items.map((item: string, i: number) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </section>
      );
    }

    // Simple Content Section
    return (
      <section className={`space-y-6 ${textAlign}`}>
        {Icon && (
          <div className="flex items-center gap-3 mb-4">
            <Icon className="w-8 h-8 text-primary" />
            <h2 className={`${titleSize} font-bold`}>{content.title}</h2>
          </div>
        )}
        {!Icon && content.title && <h2 className={`${titleSize} font-bold`}>{content.title}</h2>}

        {content.content && (
          <div
            className={`${contentSize} text-${content.content_color || "foreground"} max-w-2xl ${textAlign === "text-center" ? "mx-auto" : ""} [&_ul]:list-disc [&_ul]:ml-6 [&_ol]:list-decimal [&_ol]:ml-6 [&_li]:mb-1`}
            dangerouslySetInnerHTML={{ __html: content.content }}
          />
        )}
      </section>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Dynamic Banner */}
      {banner.image_url && (
        <div className="relative w-full h-72 md:h-96 overflow-hidden">
          <img src={banner.image_url} alt={banner.alt_text || "Lumio banner"} className="w-full h-full object-cover" />
        </div>
      )}

      <main className="flex flex-1 container mx-auto px-4 sm:px-6 py-12 gap-10 flex-col md:flex-row">
        {/* Sidebar for desktop */}
        <aside className="hidden md:block w-64 pr-6 sticky top-24 self-start">
          <div className="bg-white rounded-lg p-4 shadow-md">
            <nav className="space-y-1">
              {sections.map((section) => (
                <button
                  key={section.section_id}
                  onClick={() => navigate(`/about/${section.section_id}`)}
                  className={`block w-full text-left px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    activeSection === section.section_id
                      ? "bg-primary text-white"
                      : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  {section.section_label}
                </button>
              ))}
              <button
                onClick={() => { setActiveSection(DEVELOPER_SECTION_ID); navigate(`/about/${DEVELOPER_SECTION_ID}`); }}
                className={`block w-full text-left px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeSection === DEVELOPER_SECTION_ID
                    ? "bg-primary text-white"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                {DEVELOPER_SECTION_LABEL}
              </button>
            </nav>
          </div>
        </aside>

        {/* Mobile horizontal menu */}
        <div className="md:hidden overflow-x-auto no-scrollbar mb-6">
          <div className="flex space-x-3 pb-2 border-b border-border">
            {sections.map((section) => (
              <button
                key={section.section_id}
                onClick={() => navigate(`/about/${section.section_id}`)}
                className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  activeSection === section.section_id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted hover:bg-primary/10 text-muted-foreground"
                }`}
              >
                {section.section_label}
              </button>
            ))}
            <button
              onClick={() => { setActiveSection(DEVELOPER_SECTION_ID); navigate(`/about/${DEVELOPER_SECTION_ID}`); }}
              className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                activeSection === DEVELOPER_SECTION_ID
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted hover:bg-primary/10 text-muted-foreground"
              }`}
            >
              {DEVELOPER_SECTION_LABEL}
            </button>
          </div>
        </div>

        {/* Dynamic Content Area */}
        <div className="flex-1 animate-fadeIn max-w-5xl">
          {activeSection === DEVELOPER_SECTION_ID && (
            <div className="bg-white rounded-lg p-8 shadow-md">
              {renderDeveloperSection()}
            </div>
          )}
          {sections.map(
            (section) =>
              activeSection === section.section_id && (
                <div key={section.section_id} className="bg-white rounded-lg p-8 shadow-md">
                  {renderSection(section)}
                </div>
              ),
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default About;
