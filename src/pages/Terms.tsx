import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

const Terms = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-12">
            <p className="text-muted-foreground text-sm mb-2">Legal Policies</p>
            <h1 className="text-4xl md:text-5xl font-bold mb-4">Terms of Service</h1>
            <p className="text-muted-foreground">Last Updated: January 20, 2026</p>
          </div>

          {/* Terms Content */}
          <div className="prose prose-invert max-w-none space-y-8">
            
            <p className="text-muted-foreground leading-relaxed">
              Please read these Terms of Service (the "Terms") and our <a href="/privacy" className="text-primary hover:underline">Privacy Policy</a> carefully because they govern your use of the website and interface located at <a href="https://lumio.markets" className="text-primary hover:underline">https://lumio.markets</a> (the "Site" or the "Lumio Platform") and other services that are available or enabled by Lumio ("we," "our"), which facilitates interaction with certain decentralized cryptographic protocols on the Gravity blockchain to enable the creation, minting, buying, selling, and trading of non-fungible tokens ("NFTs"). To make these Terms easier to read, the Site and our services are collectively called the "Services".
            </p>

            <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
              <p className="text-yellow-500 font-medium">
                IMPORTANT NOTICE: BY USING THE SERVICES, YOU AGREE TO BE BOUND BY THESE TERMS. IF YOU DON'T AGREE TO BE BOUND BY THESE TERMS, YOU ARE NOT AUTHORIZED TO USE THE SERVICES.
              </p>
            </div>

            {/* Section 1 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">1. Agreement to Terms</h2>
              <p className="text-muted-foreground leading-relaxed">
                By using the Services, you agree to be bound by these Terms. If you don't agree to be bound by these Terms, you are not authorized to use the Services. We may update the Terms from time to time at our sole discretion. If we do, we'll let you know by posting the updated Terms on the Site. It's important that you review the Terms whenever we update them or you use the Services. If you continue to use the Services after we have posted updated Terms, it means that you accept and agree to the changes.
              </p>
            </section>

            {/* Section 2 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">2. Who May Use the Services</h2>
              
              <h3 className="text-xl font-semibold text-foreground">a. Eligibility</h3>
              <p className="text-muted-foreground leading-relaxed">
                You may use the Services only if you are 18 years or older and capable of forming a binding contract, and not otherwise barred from using the Services under applicable law. We will not knowingly collect personal information from any user under the age of 18.
              </p>

              <h3 className="text-xl font-semibold text-foreground">b. Compliance</h3>
              <p className="text-muted-foreground leading-relaxed">
                The Services are only available to users in certain jurisdictions who can use the Services as permitted under applicable law. You certify that you will comply with all applicable laws when using the Services. You are solely responsible for ensuring that your access and use of the Services does not violate any applicable laws.
              </p>
            </section>

            {/* Section 3 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">3. About the Services</h2>
              
              <h3 className="text-xl font-semibold text-foreground">a. The Lumio Platform</h3>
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

              <h3 className="text-xl font-semibold text-foreground">b. Transactions on the Blockchain</h3>
              <p className="text-muted-foreground leading-relaxed">
                While Lumio offers a marketplace for NFTs, it does not buy, sell, transfer or take custody of any NFTs, nor does it act as an agent or custodian for any user. Each NFT transaction occurs on the Gravity blockchain. You will be required to make or receive payments exclusively through the cryptocurrency wallet you have connected. We have no insight into or control over these payments or transactions, nor do we have the ability to reverse any transactions.
              </p>
            </section>

            {/* Section 4 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">4. Terms for Creators</h2>
              <p className="text-muted-foreground leading-relaxed">
                If you are using the Services to create and deploy NFTs or collections, you are a "Creator" and agree to the following:
              </p>
              
              <h3 className="text-xl font-semibold text-foreground">a. Royalties</h3>
              <p className="text-muted-foreground leading-relaxed">
                As a Creator, you may receive royalties on secondary sales of your NFTs as configured in your collection settings. Royalty payments are processed automatically through smart contracts.
              </p>

              <h3 className="text-xl font-semibold text-foreground">b. NFT Content</h3>
              <p className="text-muted-foreground leading-relaxed">
                You continue to own all rights to the digital art and content embodied in the NFTs you create. By using Lumio, you grant us a license to use your content for the purpose of hosting, listing, marketing, and facilitating the sale of your NFTs.
              </p>

              <h3 className="text-xl font-semibold text-foreground">c. Creator Obligations</h3>
              <p className="text-muted-foreground leading-relaxed">
                You represent and warrant that you have all rights to the content you upload, that your content does not infringe any third party's intellectual property rights, and that your NFTs comply with all applicable laws.
              </p>
            </section>

            {/* Section 5 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">5. Fees and Payments</h2>
              <p className="text-muted-foreground leading-relaxed">
                Transactions on Lumio may be subject to fees that we collect to support creators and the platform. You agree to pay all applicable fees, including gas fees charged by the Gravity blockchain. We may automatically deduct fees from transaction amounts. Gas fees fund the network of computers that run the blockchain, and you will need to pay a gas fee for each transaction.
              </p>
            </section>

            {/* Section 6 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">6. Acceptable Use Policy</h2>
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

            {/* Section 7 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">7. Intellectual Property</h2>
              <p className="text-muted-foreground leading-relaxed">
                Lumio and its licensors own all rights to the Services, including all associated intellectual property rights. You agree not to remove or alter any proprietary notices on the Services. When you purchase an NFT, you own the token itself, but this does not necessarily include ownership of the underlying intellectual property unless explicitly stated by the creator.
              </p>
            </section>

            {/* Section 8 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">8. Disclaimer of Warranties</h2>
              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-muted-foreground leading-relaxed">
                  THE SERVICES AND ANY NFTS LISTED ARE PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS WITHOUT WARRANTIES OF ANY KIND. WE MAKE NO WARRANTY THAT THE SERVICES WILL MEET YOUR REQUIREMENTS, BE AVAILABLE ON AN UNINTERRUPTED, SECURE, OR ERROR-FREE BASIS, OR BE ACCURATE, RELIABLE, COMPLETE, LEGAL, OR SAFE.
                </p>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                We do not represent or warrant that any content on the Services is accurate, complete, reliable, current, or error-free. We cannot guarantee the security of any data you disclose online.
              </p>
            </section>

            {/* Section 9 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">9. Assumption of Risk</h2>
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

            {/* Section 10 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">10. Limitation of Liability</h2>
              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-muted-foreground leading-relaxed">
                  TO THE MAXIMUM EXTENT PERMITTED BY LAW, LUMIO SHALL NOT BE LIABLE FOR ANY INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES, OR DAMAGES FOR LOST PROFITS, LOST REVENUES, LOST SAVINGS, LOSS OF DATA, SERVICE INTERRUPTION, COMPUTER DAMAGE, OR SYSTEM FAILURE ARISING OUT OF OR IN CONNECTION WITH THESE TERMS OR THE USE OF THE SERVICES.
                </p>
              </div>
            </section>

            {/* Section 11 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">11. Indemnification</h2>
              <p className="text-muted-foreground leading-relaxed">
                You will indemnify and hold Lumio and its officers, directors, employees, and agents harmless from any claims, disputes, demands, liabilities, damages, losses, and costs arising out of or in any way connected with your access to or use of the Services, your NFT content, or your violation of these Terms.
              </p>
            </section>

            {/* Section 12 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">12. Termination</h2>
              <p className="text-muted-foreground leading-relaxed">
                We may suspend, modify, or terminate your access to the Services at our sole discretion, at any time and without notice. You may disconnect your digital wallet at any time. Upon termination, you will not be entitled to a refund of any amounts you have already paid.
              </p>
            </section>

            {/* Section 13 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">13. Changes to the Services</h2>
              <p className="text-muted-foreground leading-relaxed">
                Because the Services are evolving, we may change or discontinue all or any part of the Services at any time and without notice, at our sole discretion.
              </p>
            </section>

            {/* Section 14 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">14. General Terms</h2>
              
              <h3 className="text-xl font-semibold text-foreground">a. Entire Agreement</h3>
              <p className="text-muted-foreground leading-relaxed">
                These Terms constitute the entire and exclusive understanding and agreement between Lumio and you regarding the Services.
              </p>

              <h3 className="text-xl font-semibold text-foreground">b. Severability</h3>
              <p className="text-muted-foreground leading-relaxed">
                If any part of these Terms is found to be invalid or unenforceable, the remaining parts will still apply.
              </p>

              <h3 className="text-xl font-semibold text-foreground">c. Waiver</h3>
              <p className="text-muted-foreground leading-relaxed">
                Our failure to enforce any right or provision of these Terms will not be considered a waiver of such right or provision.
              </p>
            </section>

            {/* Section 15 */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">15. Contact Information</h2>
              <p className="text-muted-foreground leading-relaxed">
                If you have any questions about these Terms or the Services, please contact us at <a href="mailto:Team@lumio.markets" className="text-primary hover:underline">Team@lumio.markets</a> or through our Discord community.
              </p>
            </section>

          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Terms;
