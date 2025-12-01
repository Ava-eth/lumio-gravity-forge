import { Navbar } from "@/components/layout/navbar";
import { useEffect, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RefreshCw, AlertCircle, Loader2, Bot } from "lucide-react";
import { toast } from "sonner";

const IFRAME_URL = "https://lumiobotui.pages.dev";
const LOAD_TIMEOUT = 15000; // 15 seconds timeout

const LumioBot = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [lastActivity, setLastActivity] = useState(Date.now());
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const loadTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    // Scroll to top on mount
    window.scrollTo(0, 0);
    
    // Set up loading timeout
    loadTimeoutRef.current = setTimeout(() => {
      if (isLoading) {
        console.error("Lumio Bot loading timeout");
        setHasError(true);
        setIsLoading(false);
        toast.error("Bot loading timeout. Please try refreshing.");
      }
    }, LOAD_TIMEOUT);

    return () => {
      if (loadTimeoutRef.current) {
        clearTimeout(loadTimeoutRef.current);
      }
    };
  }, [isLoading]);

  // Listen for postMessage events from iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // Verify origin for security
      if (event.origin !== "https://lumiobotui.pages.dev") return;
      
      console.log("Received message from Lumio Bot:", event.data);
      setLastActivity(Date.now());
      
      // Handle different message types
      if (event.data.type === "navigation") {
        console.log("Bot navigated to:", event.data.page);
      } else if (event.data.type === "error") {
        console.error("Bot error:", event.data.error);
        toast.error("Bot encountered an error");
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const handleIframeLoad = () => {
    console.log("Lumio Bot iframe loaded successfully");
    setIsLoading(false);
    setHasError(false);
    setLastActivity(Date.now());
    
    if (loadTimeoutRef.current) {
      clearTimeout(loadTimeoutRef.current);
    }
    
    toast.success("Lumio Bot loaded successfully!");
  };

  const handleIframeError = () => {
    console.error("Lumio Bot iframe failed to load");
    setIsLoading(false);
    setHasError(true);
    
    if (loadTimeoutRef.current) {
      clearTimeout(loadTimeoutRef.current);
    }
    
    toast.error("Failed to load Lumio Bot");
  };

  const handleRetry = () => {
    console.log(`Retrying Lumio Bot load (attempt ${retryCount + 1})`);
    setIsLoading(true);
    setHasError(false);
    setRetryCount(prev => prev + 1);
    setLastActivity(Date.now());
    
    // Force iframe reload by updating key
    if (iframeRef.current) {
      iframeRef.current.src = IFRAME_URL;
    }
  };

  const handleRefresh = () => {
    console.log("Manually refreshing Lumio Bot");
    toast.info("Refreshing bot...");
    handleRetry();
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Full-height iframe container */}
      <div className="flex-1 w-full relative">
        {/* Loading State */}
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm z-10">
            <Card className="p-8 flex flex-col items-center gap-4 bg-card/90 backdrop-blur">
              <Bot className="w-16 h-16 text-primary animate-pulse" />
              <div className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
                <p className="text-lg font-medium">Loading Lumio Bot...</p>
              </div>
              <p className="text-sm text-muted-foreground">
                This may take a few seconds
              </p>
            </Card>
          </div>
        )}

        {/* Error State */}
        {hasError && (
          <div className="absolute inset-0 flex items-center justify-center bg-background z-10">
            <Card className="p-8 max-w-md mx-4 flex flex-col items-center gap-4 text-center">
              <AlertCircle className="w-16 h-16 text-destructive" />
              <h2 className="text-2xl font-bold">Failed to Load Bot</h2>
              <p className="text-muted-foreground">
                The Lumio Bot couldn't be loaded. This might be due to:
              </p>
              <ul className="text-sm text-muted-foreground text-left list-disc pl-6 space-y-1">
                <li>Network connectivity issues</li>
                <li>External service temporarily unavailable</li>
                <li>Browser blocking the iframe</li>
              </ul>
              <div className="flex gap-3 mt-4">
                <Button onClick={handleRetry} className="gap-2">
                  <RefreshCw className="w-4 h-4" />
                  Retry {retryCount > 0 && `(${retryCount})`}
                </Button>
                <Button variant="outline" onClick={() => window.location.href = "/"}>
                  Go Home
                </Button>
              </div>
            </Card>
          </div>
        )}

        {/* Refresh Button - Always visible when loaded */}
        {!isLoading && !hasError && (
          <div className="absolute top-4 right-4 z-20">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              className="gap-2 bg-background/90 backdrop-blur"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh Bot
            </Button>
          </div>
        )}

        {/* Iframe */}
        <iframe
          ref={iframeRef}
          src={IFRAME_URL}
          title="Lumio BOT"
          className="w-full h-full border-0"
          style={{
            minHeight: "calc(100vh - 64px)",
            height: "100%",
          }}
          allow="clipboard-read; clipboard-write"
          sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
          onLoad={handleIframeLoad}
          onError={handleIframeError}
          key={retryCount} // Force remount on retry
        />
      </div>
    </div>
  );
};

export default LumioBot;
