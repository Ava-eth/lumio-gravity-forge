import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { WalletProvider } from "@/components/providers/WalletProvider";
import Index from "./pages/Index";
import Profile from "./pages/Profile";
import Create from "./pages/Create";
import { VerifiedCreatorRoute } from "./components/auth/VerifiedCreatorRoute";
import Creators from "./pages/Creators";
import Live from "./pages/Live";
import Admin from "./pages/Admin";
import Collections from "./pages/Collections";
import Following from "./pages/Following";
import NotFound from "./pages/NotFound";

const App = () => (
  <WalletProvider>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/profile/:address" element={<Profile />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/create" element={
            <VerifiedCreatorRoute>
              <Create />
            </VerifiedCreatorRoute>
          } />
          <Route path="/creators" element={<Creators />} />
          <Route path="/live" element={<Live />} />
          <Route path="/collections" element={<Collections />} />
          <Route path="/following" element={<Following />} />
          <Route path="/admin" element={<Admin />} />
          
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </WalletProvider>
);

export default App;
