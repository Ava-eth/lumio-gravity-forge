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
              <h3 className={`${block.content.title_size || "text-2xl"} font-bold`}>{block.content.title}</h3>
            )}
            {block.content.text && (
              <div
                className={`prose prose-lg max-w-none ${textAlign}
                  prose-headings:text-gray-900 prose-headings:font-bold prose-headings:tracking-tight
                  prose-h1:text-4xl prose-h1:mb-6 prose-h1:mt-8
                  prose-h2:text-3xl prose-h2:mb-5 prose-h2:mt-7
                  prose-h3:text-2xl prose-h3:mb-4 prose-h3:mt-6
                  prose-h4:text-xl prose-h4:mb-3 prose-h4:mt-5
                  prose-p:text-gray-700 prose-p:leading-relaxed prose-p:mb-4
                  prose-a:text-primary prose-a:no-underline hover:prose-a:underline prose-a:font-medium
                  prose-strong:text-gray-900 prose-strong:font-bold
                  prose-em:text-gray-700 prose-em:italic
                  prose-code:text-orange-700 prose-code:bg-orange-50 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-code:font-mono prose-code:before:content-[''] prose-code:after:content-['']
                  prose-pre:bg-gray-50 prose-pre:border prose-pre:border-gray-200
                  prose-blockquote:border-l-4 prose-blockquote:border-primary prose-blockquote:pl-4 prose-blockquote:italic prose-blockquote:text-gray-600
                  prose-ul:list-disc prose-ul:ml-6 prose-ul:space-y-2
                  prose-ol:list-decimal prose-ol:ml-6 prose-ol:space-y-2
                  prose-li:text-gray-700 prose-li:leading-relaxed
                  prose-img:rounded-lg prose-img:shadow-md
                  prose-hr:border-gray-300 prose-hr:my-8
                  ${block.content.text_size || "text-base"}`}
                dangerouslySetInnerHTML={{ __html: block.content.text }}
              />
            )}
          </div>
        );

      case "image":
        return (
          <div key={block.id || index} className="space-y-3 my-8">
            <img
              src={block.content.url}
              alt={block.content.alt || ""}
              className="w-full rounded-lg max-h-[500px] object-cover shadow-md border border-border"
            />
            {block.content.caption && (
              <p className="text-sm text-muted-foreground text-center italic px-4">{block.content.caption}</p>
            )}
          </div>
        );

      case "container":
        const styles = getContainerStyles(block.content.type);
        return (
          <div key={block.id || index} className={`${styles.bg} ${styles.border} border-2 rounded-lg p-5 flex gap-4 items-start my-6 shadow-sm`}>
            <div className="flex-shrink-0 mt-0.5">
              {styles.icon}
            </div>
            <div className={`text-sm flex-1 leading-relaxed ${styles.textColor}`}>
              {block.content.content}
            </div>
          </div>
        );

      case "code":
        return (
          <div key={block.id || index} className="space-y-2 my-6">
            <div className="bg-gray-50 border-2 border-orange-200 rounded-lg overflow-hidden shadow-sm">
              <div className="bg-gradient-to-r from-orange-50 to-orange-100 px-4 py-2 border-b border-orange-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-orange-800 uppercase tracking-wide">
                  {block.content.language || "code"}
                </span>
              </div>
              <div className="p-4 overflow-x-auto">
                <pre className="text-sm font-mono leading-relaxed">
                  <code className="text-gray-800">{block.content.code}</code>
                </pre>
              </div>
            </div>
          </div>
        );

      case "quote":
        return (
          <div key={block.id || index} className="border-l-4 border-primary bg-orange-50/50 pl-6 pr-4 py-4 rounded-r-lg italic my-8 shadow-sm">
            <p className="text-lg leading-relaxed text-gray-800">{block.content.text}</p>
            {block.content.author && (
              <p className="text-sm text-gray-600 mt-3 font-semibold not-italic">— {block.content.author}</p>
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
        <section className="space-y-10 mb-16">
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
      <div className="min-h-screen flex items-center justify-center bg-background bg-gradient-hero" style={{ backgroundAttachment: 'fixed' }}>
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background bg-gradient-hero" style={{ backgroundAttachment: 'fixed' }}>
      <Navbar />

      {/* Dynamic Banner */}
      {banner.image_url && (
        <div className="relative w-full h-72 md:h-96 overflow-hidden">
          <img src={banner.image_url} alt={banner.alt_text || "Lumio banner"} className="w-full h-full object-cover" />
        </div>
      )}

      <main className="flex flex-1 container mx-auto px-4 sm:px-6 py-12 gap-10 flex-col md:flex-row">
        {/* Sidebar for desktop */}
        <aside className="hidden md:block w-64 pr-4 sticky top-24 self-start">
          <div className="bg-white rounded-lg border-2 border-orange-200 p-4 shadow-md">
            <nav className="space-y-2">
              {sections.map((section) => (
                <button
                  key={section.section_id}
                  onClick={() => setActiveSection(section.section_id)}
                  className={`block w-full text-left px-3 py-2 rounded-md transition-colors font-medium ${
                    activeSection === section.section_id
                      ? "bg-gradient-to-r from-orange-100 to-orange-50 text-orange-900 border border-orange-300"
                      : "text-gray-700 hover:bg-orange-50 hover:text-orange-900"
                  }`}
                >
                  {section.section_label}
                </button>
              ))}
            </nav>
          </div>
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
        <div className="flex-1 space-y-16 animate-fadeIn max-w-4xl">
          {sections.map(
            (section) =>
              activeSection === section.section_id && (
                <div key={section.section_id} className="bg-white rounded-xl p-8 md:p-12 border-2 border-orange-200 shadow-xl">
                  {renderSection(section)}
                </div>
              ),
          )}
        </div>
      </main>

      <Footer />
      <ChatBubble />
    </div>
  );
};

export default About;
