import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { WalletProvider } from "@/components/providers/WalletProvider";
import { EventListenerProvider } from "@/components/providers/EventListenerProvider";
import { MaintenanceMode } from "@/components/MaintenanceMode";
import { AdminNotifications } from "@/components/notifications/AdminNotifications";
import { Loader2 } from "lucide-react";

// Eagerly load the landing page for fast FCP
import Index from "./pages/Index";

// Lazy-load all other pages to reduce initial bundle size
const Profile = lazy(() => import("./pages/Profile"));
const Creators = lazy(() => import("./pages/Creators"));
const Live = lazy(() => import("./pages/Live"));
const Admin = lazy(() => import("./pages/Admin"));
const Collections = lazy(() => import("./pages/Collections"));
const Following = lazy(() => import("./pages/Following"));
const Contact = lazy(() => import("./pages/Contact"));
const About = lazy(() => import("./pages/About"));
const Legal = lazy(() => import("./pages/Legal"));
const MintedNFTs = lazy(() => import("./pages/MintedNFTs"));
const NFTProfile = lazy(() => import("./pages/NFTProfile"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const LumioBot = lazy(() => import("./pages/LumioBot"));
const CollectionProfile = lazy(() => import("./pages/CollectionProfile"));
const BootcampPage = lazy(() => import("./pages/Bootcamp").then(m => ({ default: m.BootcampPage })));
const Swap = lazy(() => import("./pages/Swap"));
const MarketplaceListenerDebug = lazy(() => import("./pages/MarketplaceListenerDebug"));
const TopTraders = lazy(() => import("./pages/TopTraders"));
const Rewards = lazy(() => import("./pages/Rewards"));
const Guide = lazy(() => import("./pages/Guide"));
const FloorDebug = lazy(() => import("./pages/FloorDebug"));
const MonadDebug = lazy(() => import("./pages/MonadDebug"));
const Launchpad = lazy(() => import("./pages/Launchpad"));
const LaunchpadProjectDetail = lazy(() => import("./pages/LaunchpadProjectDetail"));
const LumioAI = lazy(() => import("./pages/LumioAI"));
const OFTBridge = lazy(() => import("./pages/OFTBridge"));
const VerifiedCreatorRoute = lazy(() => import("./components/auth/VerifiedCreatorRoute").then(m => ({ default: m.VerifiedCreatorRoute })));

// Set to true to enable maintenance mode
const MAINTENANCE_MODE = false;

function PageFallback() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );
}

const App = () => {
  // If maintenance mode is enabled, show maintenance page for all routes
  if (MAINTENANCE_MODE) {
    return <MaintenanceMode />;
  }

  return (
    <BrowserRouter>
      <WalletProvider>
        <EventListenerProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/" element={<Index />} />
                {/* Profile routes with view parameter */}
                <Route path="/profile/:address/:view" element={<Profile />} />
                <Route path="/profile/:address" element={<Profile />} />
                <Route path="/profile" element={<Profile />} />
                {/* Dedicated profile section routes (redirects to own profile with view) */}
                <Route path="/settings" element={<Profile />} />
                <Route path="/contracts" element={<Profile />} />
                <Route path="/collectibles" element={<Profile />} />
                <Route path="/erc20" element={<Profile />} />
                <Route path="/verification" element={<Profile />} />
                <Route path="/auction" element={<Profile />} />
                <Route
                  path="/create"
                  element={
                    <Suspense fallback={<PageFallback />}>
                      <VerifiedCreatorRoute>
                        <Profile />
                      </VerifiedCreatorRoute>
                    </Suspense>
                  }
                />
                <Route path="/creators" element={<Creators />} />
                <Route path="/live" element={<Live />} />
                <Route path="/live/:contractAddress" element={<Live />} />
                <Route path="/collections" element={<Collections />} />
                <Route path="/collection/:collectionAddress" element={<CollectionProfile />} />
                <Route path="/following" element={<Following />} />
                <Route path="/bootcamp" element={<BootcampPage />} />
                <Route path="/guide" element={<Guide />} />
                <Route path="/staking" element={<Navigate to="/" replace />} />
                <Route path="/swap" element={<Swap />} />
                <Route path="/liquidity" element={<Navigate to="/" replace />} />
                <Route path="/bridge" element={<Navigate to="/swap" replace />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/about" element={<About />} />
                <Route path="/about/:section" element={<About />} />
                <Route path="/terms" element={<Legal />} />
                <Route path="/privacy" element={<Legal />} />
                <Route path="/legal" element={<Legal />} />
                <Route path="/minted-nfts" element={<MintedNFTs />} />
                <Route path="/nft/:collectionAddress/:tokenId" element={<NFTProfile />} />
                <Route path="/games" element={<Navigate to="/" replace />} />
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/lumio-bot" element={<LumioBot />} />
                <Route path="/marketplace-debug" element={<MarketplaceListenerDebug />} />
                <Route path="/floor-debug" element={<FloorDebug />} />
                <Route path="/monad-debug" element={<MonadDebug />} />
                <Route path="/top-traders" element={<TopTraders />} />
                <Route path="/rewards" element={<Rewards />} />
                <Route path="/launchpad" element={<Launchpad />} />
                <Route path="/launchpad/project/:id" element={<LaunchpadProjectDetail />} />
                <Route path="/lumio-ai" element={<LumioAI />} />
                <Route path="/oft-bridge" element={<OFTBridge />} />

                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            {/* Admin Notifications - bottom right, persists across all pages */}
            <AdminNotifications />
          </TooltipProvider>
        </EventListenerProvider>
      </WalletProvider>
    </BrowserRouter>
  );
};

export default App;
