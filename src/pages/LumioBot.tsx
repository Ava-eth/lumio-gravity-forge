import { Navbar } from "@/components/layout/navbar";
import { useEffect } from "react";

const LumioBot = () => {
  useEffect(() => {
    // Scroll to top on mount
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      
      {/* Full-height iframe container */}
      <div className="flex-1 w-full">
        <iframe
          src="https://lumiobotui.pages.dev/"
          title="Lumio BOT"
          className="w-full h-full border-0"
          style={{ 
            minHeight: "calc(100vh - 64px)", // Subtract navbar height
            height: "100%"
          }}
          allow="clipboard-read; clipboard-write"
          sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
        />
      </div>
    </div>
  );
};

export default LumioBot;
