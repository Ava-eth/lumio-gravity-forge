import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { ContactForm } from "@/components/contact/ContactForm";
import { Card, CardContent } from "@/components/ui/card";
import { Mail, MessageSquare, Clock, MapPin, ChevronDown } from "lucide-react";
import { useState } from "react";

const faqs = [
  {
    question: "What is Lumio?",
    answer:
      "Lumio is a next-gen NFT marketplace for creators and collectors to mint, trade, and showcase digital assets effortlessly.",
  },
  {
    question: "How can I deploy my NFT collection?",
    answer:
      "You can deploy your collection directly from your dashboard using our Collection Factory — just set your name, symbol, and baseURI.",
  },
  {
    question: "What are Soulbound Tokens (SBTs)?",
    answer:
      "SBTs are non-transferable NFTs that represent achievements, credentials, or identity-based assets tied to your wallet.",
  },
  {
    question: "Does Lumio support royalties?",
    answer:
      "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
   {
    question: "Does Lumio support royalties?",
    answer:
      "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
   {
    question: "Does Lumio support royalties?",
    answer:
      "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
   {
    question: "Does Lumio support royalties?",
    answer:
      "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
   {
    question: "Does Lumio support royalties?",
    answer:
      "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
];

const Contact = () => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const toggleFAQ = (index: number) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="container mx-auto px-4 py-12">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">Lumio Support</h1>
          {/* <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Have questions? We're here to help. Send us a message and we'll respond as soon as possible.
          </p> */}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {/* Contact Form & FAQ */}
          <div className="lg:col-span-2">
            {/* FAQ Section */}
            <div className="w-full flex justify-center items-center py-16 bg-transparent">
              <div className="w-full max-w-4xl px-4 sm:px-6 lg:px-8">
                <h2 className="text-3xl md:text-4xl font-bold text-center mb-10 text-white">
                  FAQ
                </h2>

                <div className="space-y-4">
                  {faqs.map((faq, index) => (
                    <div
                      key={index}
                      className="border border-blue-500/40 bg-transparent rounded-2xl overflow-hidden shadow-sm shadow-blue-900/30"
                    >
                      <button
                        onClick={() => toggleFAQ(index)}
                        className="w-full flex justify-between items-center px-6 py-4 text-left focus:outline-none"
                      >
                        <span className="text-lg font-medium text-white">
                          {faq.question}
                        </span>
                        <ChevronDown
                          className={`w-5 h-5 text-blue-400 transition-transform ${
                            activeIndex === index ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {activeIndex === index && (
                        <div className="px-6 pb-4 text-blue-200 text-sm">
                          {faq.answer}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <ContactForm />
          </div>

          {/* Contact Information */}
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6 space-y-6">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-primary/10 rounded-lg">
                    <Mail className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Email</h3>
                    <p className="text-sm text-muted-foreground">
                      support@lumionft.com
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="p-3 bg-primary/10 rounded-lg">
                    <MessageSquare className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Live Chat</h3>
                    <p className="text-sm text-muted-foreground">
                      Available for verified creators
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="p-3 bg-primary/10 rounded-lg">
                    <Clock className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Response Time</h3>
                    <p className="text-sm text-muted-foreground">
                      Usually within 24 hours
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="p-3 bg-primary/10 rounded-lg">
                    <MapPin className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Based In</h3>
                    <p className="text-sm text-muted-foreground">
                      Gravity Chain Ecosystem
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <h3 className="font-semibold mb-3">FAQ</h3>
                <div className="space-y-3 text-sm">
                  <div>
                    <p className="font-medium">How do I become a verified creator?</p>
                    <p className="text-muted-foreground">
                      Complete your profile and verify via Galxe Passport
                    </p>
                  </div>
                  <div>
                    <p className="font-medium">What are the platform fees?</p>
                    <p className="text-muted-foreground">
                      50 G per NFT mint, 500 G collection fee, 1000 G deployment
                    </p>
                  </div>
                  <div>
                    <p className="font-medium">How long does IPFS upload take?</p>
                    <p className="text-muted-foreground">
                      Usually 30-60 seconds for 100 files
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Contact;
