import { Navbar } from "@/components/layout/navbar";
import { LiveCollections } from "@/components/sections/live-collections";
import { Footer } from "@/components/layout/footer";

const Live = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <LiveCollections />
      <Footer />
    </div>
  );
};

export default Live;