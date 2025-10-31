import { useAdminPrivileges } from '@/hooks/useAdminPrivileges';
import { UpcomingProjectsManagerEnhanced } from '@/components/admin/UpcomingProjectsManagerEnhanced';
import { SpotlightManager } from '@/components/admin/SpotlightManager';
import { ContractsManager } from '@/components/admin/ContractsManager';
import { AdminManager } from '@/components/admin/AdminManager';
import { PublicContractsManager } from '@/components/admin/PublicContractsManager';
import { SupportTicketsManager } from '@/components/admin/SupportTicketsManager';
import { ERC20TokensManager } from '@/components/admin/ERC20TokensManager';
import CollectionVerificationManager from '@/components/admin/CollectionVerificationManager';
import PlatformFeesManager from '@/components/admin/PlatformFeesManager';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Loader2, Shield, ShieldCheck, Sparkles, FileText, Code, Users, Globe, BookOpen, MessageCircle, Coins, CheckCircle2 } from 'lucide-react';
import { AboutUsEditor } from '@/components/admin/AboutUsEditor';

export default function Admin() {
  const { isAdmin, isLoading } = useAdminPrivileges();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <Shield className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
            <p className="text-muted-foreground">
              You need administrator privileges to access this page.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-8 h-8 text-primary" />
              <div>
                <h1 className="text-3xl font-bold">Admin Dashboard</h1>
                <p className="text-muted-foreground">Platform administration and management</p>
              </div>
            </div>
            <Button 
              variant="outline" 
              onClick={() => window.location.href = '/'}
              className="gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              Back to Home
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs defaultValue="projects" className="space-y-6">
          <TabsList className="grid w-full grid-cols-10 lg:w-auto">
            <TabsTrigger value="projects" className="gap-2">
              <FileText className="h-4 w-4" />
              Projects
            </TabsTrigger>
            <TabsTrigger value="spotlight" className="gap-2">
              <Sparkles className="h-4 w-4" />
              Spotlight
            </TabsTrigger>
            <TabsTrigger value="public" className="gap-2">
              <Globe className="h-4 w-4" />
              Public
            </TabsTrigger>
            <TabsTrigger value="support" className="gap-2">
              <MessageCircle className="h-4 w-4" />
              Support
            </TabsTrigger>
            <TabsTrigger value="verification" className="gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Verification
            </TabsTrigger>
            <TabsTrigger value="fees" className="gap-2">
              <Coins className="h-4 w-4" />
              Fees
            </TabsTrigger>
            <TabsTrigger value="contracts" className="gap-2">
              <Code className="h-4 w-4" />
              Contracts
            </TabsTrigger>
            <TabsTrigger value="tokens" className="gap-2">
              <Coins className="h-4 w-4" />
              ERC20
            </TabsTrigger>
            <TabsTrigger value="about" className="gap-2">
              <BookOpen className="h-4 w-4" />
              About Us
            </TabsTrigger>
            <TabsTrigger value="admins" className="gap-2">
              <Users className="h-4 w-4" />
              Admins
            </TabsTrigger>
          </TabsList>

          <TabsContent value="projects">
            <UpcomingProjectsManagerEnhanced />
          </TabsContent>

          <TabsContent value="spotlight">
            <SpotlightManager />
          </TabsContent>

          <TabsContent value="public">
            <PublicContractsManager />
          </TabsContent>

          <TabsContent value="support">
            <SupportTicketsManager />
          </TabsContent>

          <TabsContent value="verification">
            <CollectionVerificationManager />
          </TabsContent>

          <TabsContent value="fees">
            <PlatformFeesManager />
          </TabsContent>

          <TabsContent value="contracts">
            <ContractsManager />
          </TabsContent>

          <TabsContent value="tokens">
            <ERC20TokensManager />
          </TabsContent>

          <TabsContent value="about">
            <AboutUsEditor />
          </TabsContent>

          <TabsContent value="admins">
            <AdminManager />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
