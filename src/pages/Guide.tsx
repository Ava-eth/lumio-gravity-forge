import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  BookOpen, 
  Rocket, 
  Upload, 
  FileJson, 
  Image as ImageIcon,
  CheckCircle2,
  ExternalLink,
  AlertCircle,
  Coins,
  Palette
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Guide() {
  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-lumio-primary/10 via-lumio-secondary/10 to-lumio-primary/10 border-b">
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-4">
              Deploying Your Collection on <span className="text-lumio-primary">Lumio</span>
            </h1>
            <p className="text-xl text-muted-foreground mb-6">
              A comprehensive guide to creating, deploying, and managing your NFT collections
            </p>
            <div className="flex items-center justify-center gap-4">
              <Badge variant="secondary" className="text-sm">
                <Rocket className="h-3 w-3 mr-1" />
                Beginner Friendly
              </Badge>
              <Badge variant="secondary" className="text-sm">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Step-by-Step
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          
          {/* Overview */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-lumio-primary" />
                Steps to Create a Collection
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lumio-primary/10 text-lumio-primary font-bold">
                    1
                  </div>
                  <div>
                    <h4 className="font-semibold">Deploy the Collection</h4>
                    <p className="text-sm text-muted-foreground">Create your smart contract on-chain</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lumio-primary/10 text-lumio-primary font-bold">
                    2
                  </div>
                  <div>
                    <h4 className="font-semibold">Add Metadata</h4>
                    <p className="text-sm text-muted-foreground">Upload NFT artwork and traits</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lumio-primary/10 text-lumio-primary font-bold">
                    3
                  </div>
                  <div>
                    <h4 className="font-semibold">Mint NFTs</h4>
                    <p className="text-sm text-muted-foreground">Create tokens from your collection</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lumio-primary/10 text-lumio-primary font-bold">
                    4
                  </div>
                  <div>
                    <h4 className="font-semibold">List & Trade</h4>
                    <p className="text-sm text-muted-foreground">Sell, auction, transfer, and more</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Detailed Guide Tabs */}
          <Tabs defaultValue="deploy" className="space-y-6">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="deploy">Deploy Collection</TabsTrigger>
              <TabsTrigger value="metadata">Add Metadata</TabsTrigger>
              <TabsTrigger value="advanced">Advanced</TabsTrigger>
            </TabsList>

            {/* Deploy Tab */}
            <TabsContent value="deploy" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Rocket className="h-5 w-5" />
                    Collection Deployment
                  </CardTitle>
                  <CardDescription>
                    Create your NFT collection smart contract on Gravity blockchain
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Alert>
                    <Coins className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Platform Fee:</strong> A platform fee of <strong>1500G</strong> is required to deploy your collection on-chain.
                    </AlertDescription>
                  </Alert>

                  <div className="space-y-3">
                    <h4 className="font-semibold">Steps to Deploy:</h4>
                    <ol className="space-y-3 ml-4 list-decimal list-outside">
                      <li className="pl-2">
                        <strong>Go to your Profile</strong>
                        <p className="text-sm text-muted-foreground mt-1">Navigate to your profile page</p>
                      </li>
                      <li className="pl-2">
                        <strong>Navigate to Create & Manage</strong>
                        <p className="text-sm text-muted-foreground mt-1">Click on the "Create & Manage" tab</p>
                      </li>
                      <li className="pl-2">
                        <strong>Fill in the required collection details:</strong>
                        <ul className="ml-6 mt-2 space-y-1 list-disc text-sm text-muted-foreground">
                          <li>Collection name</li>
                          <li>Symbol (short identifier, e.g., "BAYC")</li>
                          <li>Description</li>
                          <li>Total supply (max number of NFTs)</li>
                          <li>Mint price (in G tokens)</li>
                          <li>Royalty fee (percentage for secondary sales)</li>
                          <li><strong>Collection feature</strong> (important — double-check your selection)</li>
                        </ul>
                      </li>
                      <li className="pl-2">
                        <strong>Confirm and Deploy</strong>
                        <p className="text-sm text-muted-foreground mt-1">Review your settings and deploy to blockchain</p>
                      </li>
                    </ol>
                  </div>

                  <Alert className="border-green-500/50 bg-green-500/5">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <AlertDescription>
                      Once deployment is complete, your collection is ready for the next phase: adding metadata!
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Metadata Tab */}
            <TabsContent value="metadata" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Palette className="h-5 w-5" />
                    Adding Metadata
                  </CardTitle>
                  <CardDescription>
                    NFT artwork and traits define how your collection appears on the marketplace
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Critical:</strong> Collections without metadata will not appear properly on Lumio.
                    </AlertDescription>
                  </Alert>

                  <div className="space-y-6">
                    {/* For New Creators */}
                    <div>
                      <h4 className="font-semibold text-lg mb-4">📚 Guide for New Creators</h4>
                      
                      {/* Step I */}
                      <div className="mb-6">
                        <h5 className="font-semibold flex items-center gap-2 mb-2">
                          <ImageIcon className="h-4 w-4" />
                          Step I: Prepare Your Artwork
                        </h5>
                        <p className="text-sm text-muted-foreground mb-2">
                          Name your image files sequentially, starting from 0 up to the total supply number.
                        </p>
                        <div className="bg-muted p-3 rounded-md">
                          <code className="text-xs">
                            0.png, 1.png, 2.png, 3.png ... 999.png
                          </code>
                        </div>
                      </div>

                      {/* Step II */}
                      <div className="mb-6">
                        <h5 className="font-semibold flex items-center gap-2 mb-2">
                          <Upload className="h-4 w-4" />
                          Step II: Upload Artwork
                        </h5>
                        <p className="text-sm text-muted-foreground mb-2">
                          Upload your image folder to Lumio storage and copy the public folder link.
                        </p>
                        <Alert className="my-3">
                          <AlertDescription>
                            Your folder link will look like:<br/>
                            <code className="text-xs">https://pub-1234567890.r2.dev/nft-images/12345/</code>
                          </AlertDescription>
                        </Alert>
                        <p className="text-sm text-muted-foreground">
                          To reference individual images, append the image index:
                        </p>
                        <div className="bg-muted p-3 rounded-md mt-2 space-y-1">
                          <code className="text-xs block">https://pub-1234567890.r2.dev/nft-images/12345/0.png</code>
                          <code className="text-xs block">https://pub-1234567890.r2.dev/nft-images/12345/1.png</code>
                          <code className="text-xs block">https://pub-1234567890.r2.dev/nft-images/12345/2.png</code>
                        </div>
                      </div>

                      {/* Step III */}
                      <div className="mb-6">
                        <h5 className="font-semibold flex items-center gap-2 mb-2">
                          <FileJson className="h-4 w-4" />
                          Step III: Prepare Metadata Files
                        </h5>
                        <p className="text-sm text-muted-foreground mb-2">
                          Create your metadata JSON files using the structure below, then upload them.
                        </p>
                        <div className="bg-muted p-4 rounded-md overflow-x-auto">
                          <pre className="text-xs">
{`{
  "name": "YOUR_NFT_NAME",
  "description": "DESCRIPTION_OF_YOUR_NFT_COLLECTION",
  "image": "https://pub-1234567890.r2.dev/nft-images/12345/0.png",
  "external_url": "https://your-project-website.com",
  "background_color": "HEX_COLOR_WITHOUT_HASH",
  "attributes": [
    {
      "trait_type": "TRAIT_CATEGORY_1",
      "value": "TRAIT_VALUE_1"
    },
    {
      "trait_type": "TRAIT_CATEGORY_2",
      "value": "TRAIT_VALUE_2"
    }
  ]
}`}
                          </pre>
                        </div>
                      </div>

                      {/* Step IV */}
                      <div>
                        <h5 className="font-semibold flex items-center gap-2 mb-2">
                          <CheckCircle2 className="h-4 w-4" />
                          Step IV: Upload and Deploy Metadata
                        </h5>
                        <p className="text-sm text-muted-foreground mb-2">
                          Upload your metadata files to Lumio storage and deploy them to the blockchain.
                        </p>
                        <Alert className="border-amber-500/50 bg-amber-500/5">
                          <AlertCircle className="h-4 w-4 text-amber-500" />
                          <AlertDescription>
                            <strong>Important:</strong> The image field must point to the public image URL obtained in Step II.
                          </AlertDescription>
                        </Alert>
                        <p className="text-sm text-muted-foreground mt-3">
                          Once deployed, metadata will be automatically injected into all NFTs in your collection.
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Existing Metadata URL */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ExternalLink className="h-5 w-5" />
                    Using an Existing Metadata URL
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">
                    If your metadata is already hosted and you have the URL ready, simply paste it into the 
                    <strong> Metadata Manager</strong> section and click <strong>Sync Metadata</strong>.
                  </p>
                  <div className="bg-muted p-3 rounded-md">
                    <code className="text-xs">
                      ipfs://QmXXXXXXXXXXXXXXXXXXXXXXXXXXX/
                    </code>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Advanced Tab */}
            <TabsContent value="advanced" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Advanced Features</CardTitle>
                  <CardDescription>
                    Additional capabilities for experienced creators
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="font-semibold mb-2">Collection Profile</h4>
                    <p className="text-sm text-muted-foreground">
                      A collection profile is where all NFTs from your collection are displayed once they are minted. 
                      You can customize the banner, description, and social links from your profile settings.
                    </p>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-2">Mint Scheduling</h4>
                    <p className="text-sm text-muted-foreground">
                      Set specific start and end dates for public minting. This creates anticipation and can be used 
                      for timed drops or exclusive launches.
                    </p>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-2">Featured Collections</h4>
                    <p className="text-sm text-muted-foreground">
                      Apply for verification and featured status to appear at the top of the Live page. 
                      Contact the Lumio team through the support page.
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Need Help?</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Button variant="outline" className="w-full justify-start" asChild>
                    <a href="/contact">
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Contact Support
                    </a>
                  </Button>
                  <Button variant="outline" className="w-full justify-start" asChild>
                    <a href="https://abaft-modem-5ed.notion.site/Deploying-Your-Collection-on-Lumio-2c54f922fa338067a0e4e8aa26a4e507" target="_blank" rel="noopener noreferrer">
                      <BookOpen className="h-4 w-4 mr-2" />
                      Full Notion Guide
                      <ExternalLink className="h-3 w-3 ml-auto" />
                    </a>
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
