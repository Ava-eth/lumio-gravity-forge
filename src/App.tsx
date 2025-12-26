import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { WalletProvider } from "@/components/providers/WalletProvider";
import { EventListenerProvider } from "@/components/providers/EventListenerProvider";
import { useGlobalCollectionStats } from "@/hooks/useGlobalCollectionStats";
import { MaintenanceMode } from "@/components/MaintenanceMode";
import { GoldenTicketRaffle } from "@/components/rewards/GoldenTicketRaffle";
import Index from "./pages/Index";
import Profile from "./pages/Profile";
import Create from "./pages/Create";
import { VerifiedCreatorRoute } from "./components/auth/VerifiedCreatorRoute";
import Creators from "./pages/Creators";
import Live from "./pages/Live";
import Admin from "./pages/Admin";
import Collections from "./pages/Collections";
import Following from "./pages/Following";
import Contact from "./pages/Contact";
import About from "./pages/About";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
import MintedNFTs from "./pages/MintedNFTs";
import NFTProfile from "./pages/NFTProfile";
import NotFound from "./pages/NotFound";
import Games from "./pages/Games";
import AuthCallback from "./pages/AuthCallback";
import LumioBot from "./pages/LumioBot";
import CollectionProfile from "./pages/CollectionProfile";
import { BootcampPage } from "./pages/Bootcamp";
import OpenMarketTest from "./pages/OpenMarketTest";
import Staking from "./pages/Staking";
import MarketplaceListenerDebug from "./pages/MarketplaceListenerDebug";
import TopTraders from "./pages/TopTraders";
import Rewards from "./pages/Rewards";
import Guide from "./pages/Guide";

// Set to true to enable maintenance mode
const MAINTENANCE_MODE = false;

const GlobalStatsSync = () => {
  useGlobalCollectionStats();
  return null;
};

const App = () => {
  // If maintenance mode is enabled, show maintenance page for all routes
  if (MAINTENANCE_MODE) {
    return <MaintenanceMode />;
  }

  return (
    <WalletProvider>
      <EventListenerProvider>
        <GlobalStatsSync />
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <GoldenTicketRaffle />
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
                  <VerifiedCreatorRoute>
                    <Create />
                  </VerifiedCreatorRoute>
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
              <Route path="/staking" element={<Staking />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/about" element={<About />} />
              <Route path="/about/:section" element={<About />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/minted-nfts" element={<MintedNFTs />} />
              <Route path="/nft/:collectionAddress/:tokenId" element={<NFTProfile />} />
              <Route path="/games" element={<Games />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/lumio-bot" element={<LumioBot />} />
              <Route path="/omp-test" element={<OpenMarketTest />} />
              <Route path="/marketplace-debug" element={<MarketplaceListenerDebug />} />
              <Route path="/top-traders" element={<TopTraders />} />
              <Route path="/rewards" element={<Rewards />} />

              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </EventListenerProvider>
    </WalletProvider>
  );
};

export default App;
