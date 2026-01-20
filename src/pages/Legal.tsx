import { useState, useEffect } from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { cn } from "@/lib/utils";

type LegalSection = "terms" | "privacy";

const Legal = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [activeSection, setActiveSection] = useState<LegalSection>("terms");

  // Sync with URL params or path
  useEffect(() => {
    // Check if arrived via /privacy or /terms path
    if (location.pathname === "/privacy") {
      setActiveSection("privacy");
      return;
    }
    if (location.pathname === "/terms") {
      setActiveSection("terms");
      return;
    }
    // Otherwise check query params
    const section = searchParams.get("section") as LegalSection;
    if (section === "terms" || section === "privacy") {
      setActiveSection(section);
    }
  }, [searchParams, location.pathname]);

  const handleSectionChange = (section: LegalSection) => {
    setActiveSection(section);
    navigate(`/legal?section=${section}`, { replace: true });
  };

  const navItems = [
    { id: "terms" as const, label: "Terms of Service" },
    { id: "privacy" as const, label: "Privacy Policy" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="container mx-auto px-4 py-12">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">Legal Policies</h1>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar Navigation */}
          <aside className="lg:w-64 shrink-0">
            <nav className="sticky top-24 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleSectionChange(item.id)}
                  className={cn(
                    "w-full text-left px-4 py-3 rounded-lg transition-colors",
                    activeSection === item.id
                      ? "bg-primary/10 text-primary font-medium border-l-2 border-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </aside>

          {/* Content Area */}
          <div className="flex-1 max-w-4xl">
            {activeSection === "terms" && <TermsContent />}
            {activeSection === "privacy" && <PrivacyContent />}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

// Terms of Service Content
const TermsContent = () => (
  <div>
    <div className="mb-8">
      <h2 className="text-3xl font-bold mb-2">Terms of Service</h2>
      <p className="text-muted-foreground">Last Updated: January 20, 2026</p>
    </div>

    <div className="prose prose-invert max-w-none space-y-8">
      <p className="text-muted-foreground leading-relaxed">
        Please read these Terms of Service (the "Terms") and our{" "}
        <button 
          onClick={() => window.location.href = '/legal?section=privacy'} 
          className="text-primary hover:underline"
        >
          Privacy Policy
        </button>{" "}
        carefully because they govern your use of the website and interface located at{" "}
        <a href="https://lumio.markets" className="text-primary hover:underline">
          https://lumio.markets
        </a>{" "}
        (the "Site" or the "Lumio Platform") and other services that are available or enabled by Lumio ("we," "our"), 
        which facilitates interaction with certain decentralized cryptographic protocols on the Gravity blockchain to 
        enable the creation, minting, buying, selling, and trading of non-fungible tokens ("NFTs"). To make these Terms 
        easier to read, the Site and our services are collectively called the "Services".
      </p>

      <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
        <p className="text-yellow-500 font-medium">
          IMPORTANT NOTICE: BY USING THE SERVICES, YOU AGREE TO BE BOUND BY THESE TERMS. IF YOU DON'T AGREE TO BE BOUND BY THESE TERMS, YOU ARE NOT AUTHORIZED TO USE THE SERVICES.
        </p>
      </div>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">1. Agreement to Terms</h3>
        <p className="text-muted-foreground leading-relaxed">
          By using the Services, you agree to be bound by these Terms. If you don't agree to be bound by these Terms, you are not authorized to use the Services. We may update the Terms from time to time at our sole discretion. If we do, we'll let you know by posting the updated Terms on the Site. It's important that you review the Terms whenever we update them or you use the Services. If you continue to use the Services after we have posted updated Terms, it means that you accept and agree to the changes.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">2. Who May Use the Services</h3>
        
        <h4 className="text-xl font-semibold text-foreground">a. Eligibility</h4>
        <p className="text-muted-foreground leading-relaxed">
          You may use the Services only if you are 18 years or older and capable of forming a binding contract, and not otherwise barred from using the Services under applicable law. We will not knowingly collect personal information from any user under the age of 18.
        </p>

        <h4 className="text-xl font-semibold text-foreground">b. Compliance</h4>
        <p className="text-muted-foreground leading-relaxed">
          The Services are only available to users in certain jurisdictions who can use the Services as permitted under applicable law. You certify that you will comply with all applicable laws when using the Services. You are solely responsible for ensuring that your access and use of the Services does not violate any applicable laws.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">3. About the Services</h3>
        
        <h4 className="text-xl font-semibold text-foreground">a. The Lumio Platform</h4>
        <p className="text-muted-foreground leading-relaxed">
          The Services facilitate interactions with the Gravity blockchain to allow individuals to create, mint, bid on, purchase, trade, and sell NFTs. Lumio provides the platform which is an interface to interact with smart contracts on the Gravity blockchain.
        </p>

        <p className="text-muted-foreground leading-relaxed">
          You may participate in the Services by linking your external digital wallet, which allows you to purchase, store, and engage in transactions using cryptocurrency. Before putting up your NFT for sale or making a purchase, you will need to connect your digital wallet.
        </p>

        <div className="p-4 bg-muted/50 rounded-lg space-y-3">
          <p className="text-foreground font-medium">
            LUMIO IS NOT A BROKER, FINANCIAL INSTITUTION, OR CREDITOR. THE SERVICES ARE AN ADMINISTRATIVE PLATFORM ONLY.
          </p>
          <p className="text-muted-foreground">
            Lumio facilitates transactions between the purchaser and seller on the platform but is not a party to any agreement between the purchaser and seller of NFTs or between any users.
          </p>
          <p className="text-muted-foreground">
            YOU BEAR FULL RESPONSIBILITY FOR VERIFYING THE IDENTITY, LEGITIMACY, AND AUTHENTICITY OF ASSETS YOU PURCHASE THROUGH THE LUMIO PLATFORM. LUMIO MAKES NO CLAIMS ABOUT THE IDENTITY, LEGITIMACY, OR AUTHENTICITY OF ASSETS ON THE PLATFORM.
          </p>
        </div>

        <h4 className="text-xl font-semibold text-foreground">b. Transactions on the Blockchain</h4>
        <p className="text-muted-foreground leading-relaxed">
          While Lumio offers a marketplace for NFTs, it does not buy, sell, transfer or take custody of any NFTs, nor does it act as an agent or custodian for any user. Each NFT transaction occurs on the Gravity blockchain. You will be required to make or receive payments exclusively through the cryptocurrency wallet you have connected. We have no insight into or control over these payments or transactions, nor do we have the ability to reverse any transactions.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">4. Terms for Creators</h3>
        <p className="text-muted-foreground leading-relaxed">
          If you are using the Services to create and deploy NFTs or collections, you are a "Creator" and agree to the following:
        </p>
        
        <h4 className="text-xl font-semibold text-foreground">a. Royalties</h4>
        <p className="text-muted-foreground leading-relaxed">
          As a Creator, you may receive royalties on secondary sales of your NFTs as configured in your collection settings. Royalty payments are processed automatically through smart contracts.
        </p>

        <h4 className="text-xl font-semibold text-foreground">b. NFT Content</h4>
        <p className="text-muted-foreground leading-relaxed">
          You continue to own all rights to the digital art and content embodied in the NFTs you create. By using Lumio, you grant us a license to use your content for the purpose of hosting, listing, marketing, and facilitating the sale of your NFTs.
        </p>

        <h4 className="text-xl font-semibold text-foreground">c. Creator Obligations</h4>
        <p className="text-muted-foreground leading-relaxed">
          You represent and warrant that you have all rights to the content you upload, that your content does not infringe any third party's intellectual property rights, and that your NFTs comply with all applicable laws.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">5. Fees and Payments</h3>
        <p className="text-muted-foreground leading-relaxed">
          Transactions on Lumio may be subject to fees that we collect to support creators and the platform. You agree to pay all applicable fees, including gas fees charged by the Gravity blockchain. We may automatically deduct fees from transaction amounts. Gas fees fund the network of computers that run the blockchain, and you will need to pay a gas fee for each transaction.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">6. Acceptable Use Policy</h3>
        <p className="text-muted-foreground leading-relaxed">
          You agree not to:
        </p>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>Post content that infringes intellectual property rights or violates any law</li>
          <li>Post fraudulent, false, misleading, or deceptive content</li>
          <li>Post defamatory, obscene, or offensive content</li>
          <li>Engage in wash trading or other manipulative trading activities</li>
          <li>Create or list counterfeit items</li>
          <li>Attempt to probe, scan, or test the vulnerability of our systems</li>
          <li>Use bots, scrapers, or automated tools without permission</li>
          <li>Interfere with the operation of the Services</li>
          <li>Violate any applicable law or regulation</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">7. Intellectual Property</h3>
        <p className="text-muted-foreground leading-relaxed">
          Lumio and its licensors own all rights to the Services, including all associated intellectual property rights. You agree not to remove or alter any proprietary notices on the Services. When you purchase an NFT, you own the token itself, but this does not necessarily include ownership of the underlying intellectual property unless explicitly stated by the creator.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">8. Disclaimer of Warranties</h3>
        <div className="p-4 bg-muted/50 rounded-lg">
          <p className="text-muted-foreground leading-relaxed">
            THE SERVICES AND ANY NFTS LISTED ARE PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS WITHOUT WARRANTIES OF ANY KIND. WE MAKE NO WARRANTY THAT THE SERVICES WILL MEET YOUR REQUIREMENTS, BE AVAILABLE ON AN UNINTERRUPTED, SECURE, OR ERROR-FREE BASIS, OR BE ACCURATE, RELIABLE, COMPLETE, LEGAL, OR SAFE.
          </p>
        </div>
        <p className="text-muted-foreground leading-relaxed">
          We do not represent or warrant that any content on the Services is accurate, complete, reliable, current, or error-free. We cannot guarantee the security of any data you disclose online.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">9. Assumption of Risk</h3>
        <p className="text-muted-foreground leading-relaxed">
          You accept and acknowledge:
        </p>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>The prices and liquidity of cryptocurrency assets (including NFTs) are extremely volatile</li>
          <li>You are solely responsible for determining applicable taxes on your transactions</li>
          <li>Cryptocurrency transactions may be irreversible and losses may not be recoverable</li>
          <li>There are risks associated with using blockchain-based systems, including software vulnerabilities</li>
          <li>The regulatory regime governing blockchain technologies is uncertain</li>
          <li>There are risks associated with purchasing user-generated content, including counterfeit assets</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">10. Limitation of Liability</h3>
        <div className="p-4 bg-muted/50 rounded-lg">
          <p className="text-muted-foreground leading-relaxed">
            TO THE MAXIMUM EXTENT PERMITTED BY LAW, LUMIO SHALL NOT BE LIABLE FOR ANY INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES, OR DAMAGES FOR LOST PROFITS, LOST REVENUES, LOST SAVINGS, LOSS OF DATA, SERVICE INTERRUPTION, COMPUTER DAMAGE, OR SYSTEM FAILURE ARISING OUT OF OR IN CONNECTION WITH THESE TERMS OR THE USE OF THE SERVICES.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">11. Indemnification</h3>
        <p className="text-muted-foreground leading-relaxed">
          You will indemnify and hold Lumio and its officers, directors, employees, and agents harmless from any claims, disputes, demands, liabilities, damages, losses, and costs arising out of or in any way connected with your access to or use of the Services, your NFT content, or your violation of these Terms.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">12. Termination</h3>
        <p className="text-muted-foreground leading-relaxed">
          We may suspend, modify, or terminate your access to the Services at our sole discretion, at any time and without notice. You may disconnect your digital wallet at any time. Upon termination, you will not be entitled to a refund of any amounts you have already paid.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">13. Changes to the Services</h3>
        <p className="text-muted-foreground leading-relaxed">
          Because the Services are evolving, we may change or discontinue all or any part of the Services at any time and without notice, at our sole discretion.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">14. General Terms</h3>
        
        <h4 className="text-xl font-semibold text-foreground">a. Entire Agreement</h4>
        <p className="text-muted-foreground leading-relaxed">
          These Terms constitute the entire and exclusive understanding and agreement between Lumio and you regarding the Services.
        </p>

        <h4 className="text-xl font-semibold text-foreground">b. Severability</h4>
        <p className="text-muted-foreground leading-relaxed">
          If any part of these Terms is found to be invalid or unenforceable, the remaining parts will still apply.
        </p>

        <h4 className="text-xl font-semibold text-foreground">c. Waiver</h4>
        <p className="text-muted-foreground leading-relaxed">
          Our failure to enforce any right or provision of these Terms will not be considered a waiver of such right or provision.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">15. Contact Information</h3>
        <p className="text-muted-foreground leading-relaxed">
          If you have any questions about these Terms or the Services, please contact us at{" "}
          <a href="mailto:Team@lumio.markets" className="text-primary hover:underline">
            Team@lumio.markets
          </a>{" "}
          or through our Discord community.
        </p>
      </section>
    </div>
  </div>
);

// Privacy Policy Content
const PrivacyContent = () => (
  <div>
    <div className="mb-8">
      <h2 className="text-3xl font-bold mb-2">Privacy Policy</h2>
      <p className="text-muted-foreground">Last Updated: January 20, 2026</p>
    </div>

    <div className="prose prose-invert max-w-none space-y-8">
      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">1. Introduction</h3>
        <p className="text-muted-foreground leading-relaxed">
          LUMIO NFT Marketplace ("we," "our," or "Platform") is committed to protecting your privacy. 
          This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our Platform.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">2. Information We Collect</h3>
        
        <h4 className="text-xl font-semibold text-foreground">2.1 Wallet Information</h4>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>Wallet addresses (Ethereum-compatible addresses)</li>
          <li>Transaction history on Gravity Chain</li>
          <li>Smart contract interactions</li>
          <li>Wallet connection preferences</li>
        </ul>

        <h4 className="text-xl font-semibold text-foreground mt-4">2.2 Profile Information</h4>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>Display name and bio</li>
          <li>Avatar and banner images</li>
          <li>Social media links (optional)</li>
          <li>Galxe Passport verification data</li>
        </ul>

        <h4 className="text-xl font-semibold text-foreground mt-4">2.3 NFT & Content Data</h4>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>NFT metadata (name, description, attributes)</li>
          <li>Images and media files uploaded to IPFS</li>
          <li>Smart contract details</li>
          <li>Collection information</li>
        </ul>

        <h4 className="text-xl font-semibold text-foreground mt-4">2.4 Usage Data</h4>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>IP addresses and device information</li>
          <li>Browser type and version</li>
          <li>Pages visited and actions taken</li>
          <li>Time and date of visits</li>
          <li>Referral sources</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">3. How We Use Your Information</h3>
        <p className="text-muted-foreground leading-relaxed">We use the collected information to:</p>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>Provide and maintain the Platform services</li>
          <li>Process NFT creation, minting, and trading</li>
          <li>Verify creator identities through Galxe Passport</li>
          <li>Display your profile and NFTs to other users</li>
          <li>Send notifications about platform activities</li>
          <li>Improve user experience and platform features</li>
          <li>Prevent fraud and ensure platform security</li>
          <li>Comply with legal obligations</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">4. Blockchain & IPFS Data</h3>
        
        <h4 className="text-xl font-semibold text-foreground">4.1 Public Blockchain Data</h4>
        <p className="text-muted-foreground leading-relaxed">
          All transactions on Gravity Chain are publicly visible and permanently recorded. This includes:
        </p>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>NFT minting and transfer events</li>
          <li>Contract deployment transactions</li>
          <li>Marketplace sales and bids</li>
          <li>Your wallet address and transaction history</li>
        </ul>

        <h4 className="text-xl font-semibold text-foreground mt-4">4.2 IPFS Storage</h4>
        <p className="text-muted-foreground leading-relaxed">NFT metadata uploaded to IPFS via Pinata is:</p>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>Publicly accessible through IPFS gateways</li>
          <li>Immutable and permanently stored</li>
          <li>Distributed across the IPFS network</li>
          <li>Linked to your wallet address via smart contracts</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">5. Information Sharing & Disclosure</h3>
        
        <h4 className="text-xl font-semibold text-foreground">5.1 Public Display</h4>
        <p className="text-muted-foreground leading-relaxed">By default, the following information is publicly visible:</p>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>Your display name and profile information</li>
          <li>NFTs you've created or own</li>
          <li>Marketplace listings and activities</li>
          <li>Follower/following relationships</li>
        </ul>

        <h4 className="text-xl font-semibold text-foreground mt-4">5.2 Third-Party Services</h4>
        <p className="text-muted-foreground leading-relaxed">We share data with:</p>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li><strong>Pinata:</strong> For IPFS file storage and pinning</li>
          <li><strong>Galxe:</strong> For creator verification</li>
          <li><strong>Supabase:</strong> For database and backend services</li>
          <li><strong>Wallet Providers:</strong> MetaMask, WalletConnect for authentication</li>
        </ul>

        <h4 className="text-xl font-semibold text-foreground mt-4">5.3 Legal Requirements</h4>
        <p className="text-muted-foreground leading-relaxed">
          We may disclose information if required by law, court order, or to protect rights and safety.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">6. Privacy Settings</h3>
        <p className="text-muted-foreground leading-relaxed">You can control your privacy through Profile Settings:</p>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li><strong>Profile Visibility:</strong> Public or Private</li>
          <li><strong>Show Wallet Address:</strong> On/Off</li>
          <li><strong>Show NFT Collection:</strong> On/Off</li>
          <li><strong>Show Activity:</strong> On/Off</li>
          <li><strong>Show Social Links:</strong> On/Off</li>
          <li><strong>Show Bio:</strong> On/Off</li>
        </ul>
        <p className="text-muted-foreground leading-relaxed mt-2">
          <strong>Note:</strong> Blockchain data (transactions, smart contracts) cannot be made private as they are permanently recorded.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">7. Data Security</h3>
        <p className="text-muted-foreground leading-relaxed">We implement security measures to protect your data:</p>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>Encrypted data transmission (HTTPS/TLS)</li>
          <li>Secure backend infrastructure (Supabase)</li>
          <li>Row-Level Security (RLS) policies on database</li>
          <li>Regular security audits and updates</li>
          <li>Wallet signature authentication</li>
        </ul>
        <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg mt-4">
          <p className="text-yellow-500 font-medium">
            <strong>Important:</strong> You are responsible for securing your wallet private keys. 
            We never have access to your private keys and cannot recover them if lost.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">8. Data Retention</h3>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li><strong>Profile Data:</strong> Retained while account is active</li>
          <li><strong>NFT Metadata:</strong> Permanently stored on IPFS</li>
          <li><strong>Transaction Data:</strong> Permanently on blockchain</li>
          <li><strong>Usage Logs:</strong> 90 days</li>
          <li><strong>Support Messages:</strong> 2 years</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">9. Your Rights</h3>
        <p className="text-muted-foreground leading-relaxed">You have the right to:</p>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>Access your personal data</li>
          <li>Update or correct your profile information</li>
          <li>Adjust privacy settings</li>
          <li>Request data deletion (subject to limitations)</li>
          <li>Export your data</li>
          <li>Withdraw consent for data processing</li>
        </ul>
        <p className="text-muted-foreground leading-relaxed mt-2">
          <strong>Limitations:</strong> Blockchain and IPFS data cannot be deleted due to their decentralized and immutable nature.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">10. Cookies & Tracking</h3>
        <p className="text-muted-foreground leading-relaxed">We use essential cookies for:</p>
        <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
          <li>Maintaining your session</li>
          <li>Remembering wallet connection preferences</li>
          <li>Storing UI preferences</li>
        </ul>
        <p className="text-muted-foreground leading-relaxed mt-2">
          We do not use third-party tracking or advertising cookies.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">11. Children's Privacy</h3>
        <p className="text-muted-foreground leading-relaxed">
          LUMIO is not intended for users under 18 years of age. We do not knowingly collect information from minors. 
          If we discover that a minor has provided personal information, we will delete it promptly.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">12. International Data Transfers</h3>
        <p className="text-muted-foreground leading-relaxed">
          Your data may be transferred to and processed in countries other than your own. 
          We ensure appropriate safeguards are in place for international transfers.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">13. Changes to Privacy Policy</h3>
        <p className="text-muted-foreground leading-relaxed">
          We may update this Privacy Policy periodically. Material changes will be announced on the Platform. 
          Your continued use after changes constitutes acceptance of the updated policy.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-foreground">14. Contact Us</h3>
        <p className="text-muted-foreground leading-relaxed">
          For privacy-related questions or requests, contact us at:
        </p>
        <p className="text-muted-foreground">
          <strong>Email:</strong>{" "}
          <a href="mailto:Team@lumio.markets" className="text-primary hover:underline">
            Team@lumio.markets
          </a>
          <br />
          <strong>Platform:</strong> LUMIO Message Center
        </p>
      </section>
    </div>
  </div>
);

export default Legal;
