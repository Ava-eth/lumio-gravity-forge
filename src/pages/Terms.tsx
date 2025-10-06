import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const Terms = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-center">Terms of Service</h1>
          <p className="text-muted-foreground text-center mb-8">Last updated: {new Date().toLocaleDateString()}</p>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>1. Acceptance of Terms</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  By accessing and using LUMIO NFT Marketplace ("Platform"), you accept and agree to be bound by these Terms of Service. 
                  If you do not agree to these terms, please do not use the Platform.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>2. Platform Description</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  LUMIO is a decentralized NFT marketplace built on Gravity Chain that enables:
                </p>
                <ul>
                  <li>NFT creation, minting, and trading</li>
                  <li>Smart contract deployment for verified creators</li>
                  <li>IPFS metadata storage integration</li>
                  <li>Live minting events and collections</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>3. User Eligibility</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  You must be at least 18 years old to use this Platform. By using LUMIO, you represent and warrant that you:
                </p>
                <ul>
                  <li>Are of legal age in your jurisdiction</li>
                  <li>Have the legal capacity to enter into these Terms</li>
                  <li>Will comply with all applicable laws and regulations</li>
                  <li>Have a compatible Web3 wallet (MetaMask, WalletConnect)</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>4. Creator Verification</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  To become a verified creator and access advanced features, users must:
                </p>
                <ul>
                  <li>Complete their profile with accurate information</li>
                  <li>Verify their identity through Galxe Passport</li>
                  <li>Maintain good standing on the platform</li>
                  <li>Comply with content and copyright guidelines</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>5. Platform Fees</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  LUMIO charges the following fees in G tokens:
                </p>
                <ul>
                  <li><strong>Contract Deployment:</strong> 1,000 G</li>
                  <li><strong>Collection Fee:</strong> 500 G (one-time on first mint)</li>
                  <li><strong>NFT Minting Fee:</strong> 50 G per NFT</li>
                  <li><strong>Marketplace Fee:</strong> 2.5% on sales</li>
                </ul>
                <p>Fees are subject to change with 30 days notice.</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>6. Intellectual Property Rights</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  By uploading content to LUMIO, you represent that you:
                </p>
                <ul>
                  <li>Own or have the necessary rights to the content</li>
                  <li>Have permission to mint and sell the NFTs</li>
                  <li>Will not infringe on third-party intellectual property</li>
                  <li>Grant LUMIO a license to display and promote your content</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>7. Prohibited Activities</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  Users are prohibited from:
                </p>
                <ul>
                  <li>Uploading illegal, harmful, or offensive content</li>
                  <li>Infringing on intellectual property rights</li>
                  <li>Manipulating prices or engaging in wash trading</li>
                  <li>Creating fake accounts or impersonating others</li>
                  <li>Attempting to exploit platform vulnerabilities</li>
                  <li>Uploading malware or malicious code</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>8. Smart Contracts & Blockchain</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  You understand and agree that:
                </p>
                <ul>
                  <li>All transactions are recorded on Gravity Chain blockchain</li>
                  <li>Smart contract interactions are irreversible</li>
                  <li>You are responsible for gas fees and transaction costs</li>
                  <li>LUMIO does not control the blockchain network</li>
                  <li>Network congestion may affect transaction times</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>9. IPFS Storage</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  NFT metadata is stored on IPFS via Pinata:
                </p>
                <ul>
                  <li>Content uploaded to IPFS is immutable and permanent</li>
                  <li>LUMIO uses Pinata for reliable pinning services</li>
                  <li>Users should backup their metadata independently</li>
                  <li>File size limits: 5MB per file, 500MB total per collection</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>10. Disclaimer of Warranties</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  THE PLATFORM IS PROVIDED "AS IS" WITHOUT WARRANTIES OF ANY KIND. LUMIO DOES NOT GUARANTEE:
                </p>
                <ul>
                  <li>Uninterrupted or error-free service</li>
                  <li>The value or liquidity of any NFT</li>
                  <li>Third-party wallet or blockchain functionality</li>
                  <li>IPFS content availability</li>
                  <li>Protection against loss, theft, or hacking</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>11. Limitation of Liability</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  LUMIO and its operators shall not be liable for:
                </p>
                <ul>
                  <li>Loss of NFTs, cryptocurrency, or digital assets</li>
                  <li>Unauthorized access to your wallet</li>
                  <li>Smart contract bugs or exploits</li>
                  <li>Blockchain network failures</li>
                  <li>Third-party service interruptions</li>
                  <li>Changes in cryptocurrency or NFT values</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>12. Termination</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  LUMIO reserves the right to:
                </p>
                <ul>
                  <li>Suspend or terminate accounts that violate these Terms</li>
                  <li>Remove content that infringes on rights or policies</li>
                  <li>Revoke verified creator status for misconduct</li>
                  <li>Modify or discontinue platform features</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>13. Changes to Terms</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  LUMIO may update these Terms at any time. Continued use of the Platform after changes constitutes acceptance of the new Terms. 
                  Material changes will be announced via the platform.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>14. Governing Law</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  These Terms shall be governed by and construed in accordance with applicable laws. 
                  Disputes shall be resolved through arbitration in accordance with international arbitration rules.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>15. Contact Information</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  For questions about these Terms, please contact us at:
                </p>
                <p className="font-semibold">
                  Email: support@lumionft.com<br />
                  Platform: LUMIO Message Center
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Terms;
