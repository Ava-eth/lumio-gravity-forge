import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { ChatBubble } from "@/components/chat/ChatBubble";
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
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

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

const About = () => {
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

      if (contentSections.length > 0 && !activeSection) {
        setActiveSection(contentSections[0].section_id);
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
          bg: "bg-blue-50 dark:bg-blue-950",
          border: "border-blue-200 dark:border-blue-800",
          icon: <Info className="w-5 h-5 text-blue-600" />,
        };
      case "warning":
        return {
          bg: "bg-yellow-50 dark:bg-yellow-950",
          border: "border-yellow-200 dark:border-yellow-800",
          icon: <AlertTriangle className="w-5 h-5 text-yellow-600" />,
        };
      case "success":
        return {
          bg: "bg-green-50 dark:bg-green-950",
          border: "border-green-200 dark:border-green-800",
          icon: <CheckCircle className="w-5 h-5 text-green-600" />,
        };
      case "error":
        return {
          bg: "bg-red-50 dark:bg-red-950",
          border: "border-red-200 dark:border-red-800",
          icon: <AlertCircle className="w-5 h-5 text-red-600" />,
        };
      default:
        return {
          bg: "bg-gray-50 dark:bg-gray-950",
          border: "border-gray-200 dark:border-gray-800",
          icon: <Info className="w-5 h-5 text-gray-600" />,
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
              <h3 className={`${block.content.title_size || "text-2xl"} font-bold`}>{block.content.title}</h3>
            )}
            {block.content.text && (
              <div
                className={`${block.content.text_size || "text-base"} max-w-2xl ${textAlign === "text-center" ? "mx-auto" : ""} [&_ul]:list-disc [&_ul]:ml-6 [&_ol]:list-decimal [&_ol]:ml-6 [&_li]:mb-1 [&_a]:text-primary [&_a]:underline hover:[&_a]:no-underline`}
                dangerouslySetInnerHTML={{ __html: block.content.text }}
              />
            )}
          </div>
        );

      case "image":
        return (
          <div key={block.id || index} className="space-y-2">
            <img
              src={block.content.url}
              alt={block.content.alt || ""}
              className="w-full rounded-lg max-h-96 object-cover"
            />
            {block.content.caption && (
              <p className="text-sm text-muted-foreground text-center italic">{block.content.caption}</p>
            )}
          </div>
        );

      case "container":
        const styles = getContainerStyles(block.content.type);
        return (
          <div key={block.id || index} className={`${styles.bg} ${styles.border} border-2 rounded-lg p-4 flex gap-3`}>
            {styles.icon}
            <p className="text-sm flex-1">{block.content.content}</p>
          </div>
        );

      case "code":
        return (
          <div key={block.id || index} className="space-y-2">
            <div className="bg-muted rounded-lg p-4 overflow-x-auto">
              <div className="text-xs text-muted-foreground mb-2 uppercase">{block.content.language || "code"}</div>
              <pre className="text-sm font-mono whitespace-pre-wrap">
                <code>{block.content.code}</code>
              </pre>
            </div>
          </div>
        );

      case "quote":
        return (
          <div key={block.id || index} className="border-l-4 border-primary pl-6 py-2 italic my-6">
            <p className="text-lg">{block.content.text}</p>
            {block.content.author && <p className="text-sm text-muted-foreground mt-2">— {block.content.author}</p>}
          </div>
        );

      case "divider":
        return <hr key={block.id || index} className="my-8 border-t-2 border-border" />;

      case "emoji":
        return (
          <div key={block.id || index} className="text-6xl text-center my-6">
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
        <section className="space-y-8">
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
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'linear-gradient(135deg, hsl(200 90% 50%) 0%, hsl(220 80% 45%) 50%, hsl(225 85% 35%) 100%)', backgroundAttachment: 'fixed' }}>
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(135deg, hsl(200 90% 50%) 0%, hsl(220 80% 45%) 50%, hsl(225 85% 35%) 100%)', backgroundAttachment: 'fixed' }}>
      <Navbar />

      {/* Dynamic Banner */}
      {banner.image_url && (
        <div className="relative w-full h-72 md:h-96 overflow-hidden">
          <img src={banner.image_url} alt={banner.alt_text || "Lumio banner"} className="w-full h-full object-cover" />
        </div>
      )}

      <main className="flex flex-1 container mx-auto px-4 sm:px-6 py-12 gap-10 flex-col md:flex-row">
        {/* Sidebar for desktop */}
        <aside className="hidden md:block w-64 border-r border-border pr-4 sticky top-24 self-start">
          <nav className="space-y-2">
            {sections.map((section) => (
              <button
                key={section.section_id}
                onClick={() => setActiveSection(section.section_id)}
                className={`block w-full text-left px-3 py-2 rounded-md transition-colors font-medium ${
                  activeSection === section.section_id
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-primary"
                }`}
              >
                {section.section_label}
              </button>
            ))}
          </nav>
        </aside>

        {/* Mobile horizontal menu */}
        <div className="md:hidden overflow-x-auto no-scrollbar mb-6">
          <div className="flex space-x-3 pb-2 border-b border-border">
            {sections.map((section) => (
              <button
                key={section.section_id}
                onClick={() => setActiveSection(section.section_id)}
                className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  activeSection === section.section_id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted hover:bg-primary/10 text-muted-foreground"
                }`}
              >
                {section.section_label}
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Content Area */}
        <div className="flex-1 space-y-12 animate-fadeIn">
          {sections.map(
            (section) =>
              activeSection === section.section_id && <div key={section.section_id}>{renderSection(section)}</div>,
          )}
        </div>
      </main>

      <Footer />
      <ChatBubble />
    </div>
  );
};

export default About;
