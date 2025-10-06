import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Rocket, Users, Shield, Zap, Target, Heart } from "lucide-react";

const About = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="container mx-auto px-4 py-12">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <h1 className="text-4xl md:text-6xl font-bold mb-6">About LUMIO</h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            The premier NFT marketplace built on Gravity Chain, empowering creators and collectors in the Web3 ecosystem.
          </p>
        </div>

        {/* Mission Section */}
        <div className="max-w-4xl mx-auto mb-16">
          <Card>
            <CardContent className="p-8">
              <div className="flex items-center gap-3 mb-4">
                <Target className="w-8 h-8 text-primary" />
                <h2 className="text-3xl font-bold">Our Mission</h2>
              </div>
              <p className="text-lg text-muted-foreground leading-relaxed">
                LUMIO is dedicated to democratizing NFT creation and trading on the Gravity Chain. 
                We believe in empowering verified creators with professional-grade tools while making 
                NFT collecting accessible to everyone. Our platform combines cutting-edge blockchain 
                technology with an intuitive user experience, fostering a vibrant community of artists, 
                collectors, and innovators.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Values Section */}
        <div className="mb-16">
          <h2 className="text-3xl font-bold text-center mb-8">Our Values</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
            <Card>
              <CardContent className="p-6">
                <div className="p-3 bg-primary/10 rounded-lg w-fit mb-4">
                  <Shield className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold mb-2">Security First</h3>
                <p className="text-muted-foreground">
                  Built on Gravity Chain with robust smart contracts and secure IPFS storage for your digital assets.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="p-3 bg-primary/10 rounded-lg w-fit mb-4">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold mb-2">Creator Focused</h3>
                <p className="text-muted-foreground">
                  Empowering verified creators with advanced tools for contract deployment, metadata management, and more.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="p-3 bg-primary/10 rounded-lg w-fit mb-4">
                  <Zap className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold mb-2">Fast & Efficient</h3>
                <p className="text-muted-foreground">
                  Leveraging Gravity Chain's high-performance infrastructure for lightning-fast transactions.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="p-3 bg-primary/10 rounded-lg w-fit mb-4">
                  <Heart className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold mb-2">Community Driven</h3>
                <p className="text-muted-foreground">
                  Built by the community, for the community. We listen to feedback and continuously improve.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="p-3 bg-primary/10 rounded-lg w-fit mb-4">
                  <Rocket className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold mb-2">Innovation</h3>
                <p className="text-muted-foreground">
                  Constantly pushing boundaries with new features like live minting, batch uploads, and more.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="p-3 bg-primary/10 rounded-lg w-fit mb-4">
                  <Shield className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold mb-2">Transparency</h3>
                <p className="text-muted-foreground">
                  Open communication, fair fees, and clear processes. No hidden costs or surprises.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Platform Features */}
        <div className="max-w-4xl mx-auto mb-16">
          <h2 className="text-3xl font-bold text-center mb-8">What We Offer</h2>
          <Card>
            <CardContent className="p-8 space-y-6">
              <div>
                <h3 className="text-xl font-semibold mb-2">For Creators</h3>
                <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                  <li>Deploy your own NFT smart contracts</li>
                  <li>Upload complete metadata collections to IPFS</li>
                  <li>Set custom mint prices and royalties</li>
                  <li>Manage whitelist and public minting</li>
                  <li>Track sales and analytics</li>
                </ul>
              </div>

              <div>
                <h3 className="text-xl font-semibold mb-2">For Collectors</h3>
                <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                  <li>Discover and mint NFTs from verified creators</li>
                  <li>Trade on the marketplace with low fees</li>
                  <li>Participate in live minting events</li>
                  <li>Follow your favorite creators</li>
                  <li>Build your digital collection</li>
                </ul>
              </div>

              <div>
                <h3 className="text-xl font-semibold mb-2">Platform Benefits</h3>
                <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                  <li>Low transaction fees on Gravity Chain</li>
                  <li>Decentralized IPFS storage via Pinata</li>
                  <li>Secure wallet integration (MetaMask, WalletConnect)</li>
                  <li>Real-time activity feeds and notifications</li>
                  <li>Mobile-responsive design</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Call to Action */}
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl font-bold mb-4">Join Our Community</h2>
          <p className="text-lg text-muted-foreground mb-8">
            Whether you're a creator looking to launch your collection or a collector seeking unique digital art, 
            LUMIO is your gateway to the Gravity Chain NFT ecosystem.
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default About;
