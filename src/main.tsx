import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";

// Simple caching: fetch once, keep during navigation, reload for fresh data
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity, // Never auto-refetch - user reloads for fresh data
      gcTime: 30 * 60 * 1000, // Keep in memory during navigation
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      refetchOnMount: false, // Use cached data if available
      retry: 1,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </HelmetProvider>,
);
