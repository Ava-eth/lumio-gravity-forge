import { useEffect } from "react";
import { Loader2 } from "lucide-react";

const LUMIO_BOT_URL = "https://lumiobotui.pages.dev";

const LumioBot = () => {
  useEffect(() => {
    // Redirect to external Lumio Bot (OAuth works properly there)
    window.location.href = LUMIO_BOT_URL;
  }, []);


  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
        <p className="text-lg text-muted-foreground">Redirecting to Lumio Bot...</p>
      </div>
    </div>
  );
};

export default LumioBot;
