import { Sparkles } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

export function LumioAIChat() {
  const navigate = useNavigate();
  const location = useLocation();

  // Hide on the AI dashboard itself
  if (location.pathname === "/lumio-ai") return null;

  return (
    <button
      onClick={() => navigate("/lumio-ai")}
      className="fixed bottom-6 right-4 sm:right-6 z-[9997] h-14 w-14 rounded-full flex items-center justify-center shadow-lg transition-all duration-300 hover:scale-110 hover:shadow-xl group"
      style={{
        background: "linear-gradient(135deg, #f97316, #ec4899, #8b5cf6, #3b82f6, #10b981)",
        backgroundSize: "200% 200%",
        animation: "rainbow-shift 4s ease infinite",
      }}
      title="Lumio AI — Market Agent"
    >
      <Sparkles className="h-6 w-6 text-white drop-shadow-md group-hover:animate-pulse" />

      {/* Glow ring */}
      <span className="absolute inset-0 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{
          background: "linear-gradient(135deg, #f97316, #ec4899, #8b5cf6, #3b82f6, #10b981)",
          backgroundSize: "200% 200%",
          animation: "rainbow-shift 4s ease infinite",
          filter: "blur(12px)",
          zIndex: -1,
        }}
      />

      <style>{`
        @keyframes rainbow-shift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
      `}</style>
    </button>
  );
}
