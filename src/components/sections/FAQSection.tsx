import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";

export default function FAQSection() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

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
  ];

  const toggleFAQ = (index: number) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  return (
    <div className="w-full flex justify-center items-center py-16 bg-gradient-to-b from-[#001f3f] to-[#000814]">
      <div className="w-full max-w-4xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-center mb-10 text-white">
          Frequently Asked Questions
        </h2>
        <div className="space-y-4">
          {faqs.map((faq, index) => (
            <div
              key={index}
              className="border border-blue-500/40 bg-blue-900/30 backdrop-blur-md rounded-2xl overflow-hidden shadow-md shadow-blue-900/40"
            >
              <button
                onClick={() => toggleFAQ(index)}
                className="w-full flex justify-between items-center px-6 py-4 text-left focus:outline-none"
              >
                <span className="text-lg font-medium text-white">
                  {faq.question}
                </span>
                <motion.div
                  animate={{ rotate: activeIndex === index ? 180 : 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <ChevronDown className="text-blue-400" />
                </motion.div>
              </button>

              <AnimatePresence>
                {activeIndex === index && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="px-6 pb-4 text-gray-300"
                  >
                    {faq.answer}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
