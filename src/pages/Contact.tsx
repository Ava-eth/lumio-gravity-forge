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
    question: "Can I use Lumio without crypto knowledge?",
    answer:
      "Absolutely — our interface is designed for simplicity, even for users new to Web3.",
  },
  {
    question: "Is Lumio multi-chain?",
    answer:
      "Yes, Lumio supports multiple chains including Gravity Chain and EVM-compatible networks.",
  },
  {
    question: "How do I become a verified creator?",
    answer:
      "Complete your Lumio profile and verify using Galxe Passport to unlock creator benefits.",
  },
  {
    question: "What are the platform fees?",
    answer:
      "50 G per NFT mint, 500 G per collection deployment, and 1000 G for advanced contract setup.",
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
        {/* Header */}
        <div className="text-left mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">Lumio Support</h1>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {/* FAQ Section */}
          <div className="lg:col-span-2 flex justify-center items-start bg-transparent">
            <div className="w-full max-w-4xl px-4 sm:px-6 lg:px-8">
              <h2 className="text-3xl md:text-4xl font-bold text-center mb-10 text-white">
                Frequently Asked Questions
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
                        className={`w-5 h-5 text-blue-400 transition-transform duration-200 ${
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

          {/* Contact Form */}
          <div className="flex justify-center">
            <ContactForm />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Contact;
