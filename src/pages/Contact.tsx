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
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
  {
    question: "Does Lumio support royalties?",
    answer: "Yes, Lumio integrates ERC2981 royalties by default, so creators earn automatically on secondary sales.",
  },
];
const Contact = () => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const toggleFAQ = (index: number) => {
    setActiveIndex(activeIndex === index ? null : index);
  };
  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, hsl(200 90% 50%) 0%, hsl(220 80% 45%) 50%, hsl(225 85% 35%) 100%)', backgroundAttachment: 'fixed' }}>
      <Navbar />

      <main className="container mx-auto px-4 py-12">
        {/* Hero Section */}
        <div className="text-left mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">Lumio Support</h1>
          {/* <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Have questions? We're here to help. Send us a message and we'll respond as soon as possible.
           </p> */}
        </div>

        <div className="min-h-screen w-full px-4 sm:px-6 lg:px-8 py-12 flex flex-col items-center justify-center">
          {/* Contact Form & FAQ */}
          <div className="lg:col-span-2">
            {/* FAQ Section */}
            <div className="w-full flex justify-center items-center py-16 bg-transparent">
              <div className="w-full max-w-4xl px-4 sm:px-6 lg:px-8">
                <h2 className="text-3xl md:text-4xl font-bold text-center mb-10 text-white">FAQ</h2>

                <div className="space-y-4">
                  {faqs.map((faq, index) => (
                    <div
                      key={index}
                      className="border border-blue-500/40 bg-transparent rounded-2xl overflow-hidden shadow-sm shadow-blue-900/30"
                    >
                      <button
                        onClick={() => toggleFAQ(index)}
                        className="w-full flex justify-between items-center text-left focus:outline-none px-[100px] py-[14px] mx-[64px]"
                      >
                        <span className="text-lg font-medium text-white">{faq.question}</span>
                        <ChevronDown
                          className={`w-5 h-5 text-blue-400 transition-transform ${activeIndex === index ? "rotate-180" : ""}`}
                        />
                      </button>

                      {activeIndex === index && <div className="px-6 pb-4 text-blue-200 text-sm">{faq.answer}</div>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <ContactForm />

      <Footer />
    </div>
  );
};
export default Contact;
