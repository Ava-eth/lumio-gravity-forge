import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const Privacy = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-center">Privacy Policy</h1>
          <p className="text-muted-foreground text-center mb-8">Last updated: {new Date().toLocaleDateString()}</p>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>1. Introduction</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  LUMIO NFT Marketplace ("we," "our," or "Platform") is committed to protecting your privacy. 
                  This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our Platform.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>2. Information We Collect</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <h4 className="font-semibold">2.1 Wallet Information</h4>
                <ul>
                  <li>Wallet addresses (Ethereum-compatible addresses)</li>
                  <li>Transaction history on Gravity Chain</li>
                  <li>Smart contract interactions</li>
                  <li>Wallet connection preferences</li>
                </ul>

                <h4 className="font-semibold mt-4">2.2 Profile Information</h4>
                <ul>
                  <li>Display name and bio</li>
                  <li>Avatar and banner images</li>
                  <li>Social media links (optional)</li>
                  <li>Galxe Passport verification data</li>
                </ul>

                <h4 className="font-semibold mt-4">2.3 NFT & Content Data</h4>
                <ul>
                  <li>NFT metadata (name, description, attributes)</li>
                  <li>Images and media files uploaded to IPFS</li>
                  <li>Smart contract details</li>
                  <li>Collection information</li>
                </ul>

                <h4 className="font-semibold mt-4">2.4 Usage Data</h4>
                <ul>
                  <li>IP addresses and device information</li>
                  <li>Browser type and version</li>
                  <li>Pages visited and actions taken</li>
                  <li>Time and date of visits</li>
                  <li>Referral sources</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>3. How We Use Your Information</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>We use the collected information to:</p>
                <ul>
                  <li>Provide and maintain the Platform services</li>
                  <li>Process NFT creation, minting, and trading</li>
                  <li>Verify creator identities through Galxe Passport</li>
                  <li>Display your profile and NFTs to other users</li>
                  <li>Send notifications about platform activities</li>
                  <li>Improve user experience and platform features</li>
                  <li>Prevent fraud and ensure platform security</li>
                  <li>Comply with legal obligations</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>4. Blockchain & IPFS Data</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <h4 className="font-semibold">4.1 Public Blockchain Data</h4>
                <p>
                  All transactions on Gravity Chain are publicly visible and permanently recorded. This includes:
                </p>
                <ul>
                  <li>NFT minting and transfer events</li>
                  <li>Contract deployment transactions</li>
                  <li>Marketplace sales and bids</li>
                  <li>Your wallet address and transaction history</li>
                </ul>

                <h4 className="font-semibold mt-4">4.2 IPFS Storage</h4>
                <p>
                  NFT metadata uploaded to IPFS via Pinata is:
                </p>
                <ul>
                  <li>Publicly accessible through IPFS gateways</li>
                  <li>Immutable and permanently stored</li>
                  <li>Distributed across the IPFS network</li>
                  <li>Linked to your wallet address via smart contracts</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>5. Information Sharing & Disclosure</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <h4 className="font-semibold">5.1 Public Display</h4>
                <p>
                  By default, the following information is publicly visible:
                </p>
                <ul>
                  <li>Your display name and profile information</li>
                  <li>NFTs you've created or own</li>
                  <li>Marketplace listings and activities</li>
                  <li>Follower/following relationships</li>
                </ul>

                <h4 className="font-semibold mt-4">5.2 Third-Party Services</h4>
                <p>We share data with:</p>
                <ul>
                  <li><strong>Pinata:</strong> For IPFS file storage and pinning</li>
                  <li><strong>Galxe:</strong> For creator verification</li>
                  <li><strong>Supabase:</strong> For database and backend services</li>
                  <li><strong>Wallet Providers:</strong> MetaMask, WalletConnect for authentication</li>
                </ul>

                <h4 className="font-semibold mt-4">5.3 Legal Requirements</h4>
                <p>
                  We may disclose information if required by law, court order, or to protect rights and safety.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>6. Privacy Settings</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  You can control your privacy through Profile Settings:
                </p>
                <ul>
                  <li><strong>Profile Visibility:</strong> Public or Private</li>
                  <li><strong>Show Wallet Address:</strong> On/Off</li>
                  <li><strong>Show NFT Collection:</strong> On/Off</li>
                  <li><strong>Show Activity:</strong> On/Off</li>
                  <li><strong>Show Social Links:</strong> On/Off</li>
                  <li><strong>Show Bio:</strong> On/Off</li>
                </ul>
                <p className="mt-2">
                  Note: Blockchain data (transactions, smart contracts) cannot be made private as they are permanently recorded.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>7. Data Security</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  We implement security measures to protect your data:
                </p>
                <ul>
                  <li>Encrypted data transmission (HTTPS/TLS)</li>
                  <li>Secure backend infrastructure (Supabase)</li>
                  <li>Row-Level Security (RLS) policies on database</li>
                  <li>Regular security audits and updates</li>
                  <li>Wallet signature authentication</li>
                </ul>
                <p className="mt-2">
                  <strong>Important:</strong> You are responsible for securing your wallet private keys. 
                  We never have access to your private keys and cannot recover them if lost.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>8. Data Retention</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <ul>
                  <li><strong>Profile Data:</strong> Retained while account is active</li>
                  <li><strong>NFT Metadata:</strong> Permanently stored on IPFS</li>
                  <li><strong>Transaction Data:</strong> Permanently on blockchain</li>
                  <li><strong>Usage Logs:</strong> 90 days</li>
                  <li><strong>Support Messages:</strong> 2 years</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>9. Your Rights</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  You have the right to:
                </p>
                <ul>
                  <li>Access your personal data</li>
                  <li>Update or correct your profile information</li>
                  <li>Adjust privacy settings</li>
                  <li>Request data deletion (subject to limitations)</li>
                  <li>Export your data</li>
                  <li>Withdraw consent for data processing</li>
                </ul>
                <p className="mt-2">
                  <strong>Limitations:</strong> Blockchain and IPFS data cannot be deleted due to their decentralized and immutable nature.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>10. Cookies & Tracking</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  We use essential cookies for:
                </p>
                <ul>
                  <li>Maintaining your session</li>
                  <li>Remembering wallet connection preferences</li>
                  <li>Storing UI preferences</li>
                </ul>
                <p className="mt-2">
                  We do not use third-party tracking or advertising cookies.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>11. Children's Privacy</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  LUMIO is not intended for users under 18 years of age. We do not knowingly collect information from minors. 
                  If we discover that a minor has provided personal information, we will delete it promptly.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>12. International Data Transfers</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  Your data may be transferred to and processed in countries other than your own. 
                  We ensure appropriate safeguards are in place for international transfers.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>13. Changes to Privacy Policy</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  We may update this Privacy Policy periodically. Material changes will be announced on the Platform. 
                  Your continued use after changes constitutes acceptance of the updated policy.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>14. Contact Us</CardTitle>
              </CardHeader>
              <CardContent className="prose dark:prose-invert max-w-none">
                <p>
                  For privacy-related questions or requests, contact us at:
                </p>
                <p className="font-semibold">
                  Email: privacy@lumionft.com<br />
                  Support: support@lumionft.com<br />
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

export default Privacy;
