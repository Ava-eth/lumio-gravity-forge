import { TrendingUp, Zap, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
export function Hero() {
  const navigate = useNavigate();
  return <section className="relative overflow-hidden bg-gradient-to-br from-background via-lumio-surface/50 to-background">
      {/* Background Effects */}
      <div className="absolute inset-0 bg-gradient-to-r from-lumio-primary/5 via-transparent to-lumio-secondary/5" />
      <div className="absolute top-20 left-20 w-72 h-72 bg-lumio-primary/10 rounded-full blur-3xl" />
      <div className="absolute bottom-20 right-20 w-96 h-96 bg-lumio-secondary/10 rounded-full blur-3xl" />
      
      
    </section>;
}