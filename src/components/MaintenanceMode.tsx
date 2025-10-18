import { Construction, Wrench, Clock } from "lucide-react";

export function MaintenanceMode() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-muted/30 to-background p-4">
      <div className="max-w-2xl w-full text-center space-y-8 animate-fade-in">
        {/* Icon */}
        <div className="flex justify-center">
          <div className="relative">
            <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full" />
            <div className="relative bg-muted/50 backdrop-blur-sm rounded-full p-8 border border-border/50">
              <Construction className="w-24 h-24 text-primary" />
            </div>
          </div>
        </div>

        {/* Title */}
        <div className="space-y-3">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
            Under Maintenance
          </h1>
          <p className="text-xl text-muted-foreground">
            We're making things better for you
          </p>
        </div>

        {/* Description */}
        <div className="space-y-4 text-muted-foreground max-w-lg mx-auto">
          <div className="flex items-center justify-center gap-2">
            <Wrench className="w-5 h-5 text-primary" />
            <p>Our platform is currently undergoing scheduled maintenance.</p>
          </div>
          <div className="flex items-center justify-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            <p>We'll be back online shortly.</p>
          </div>
        </div>

        {/* Additional Info */}
        <div className="pt-8 border-t border-border/50">
          <p className="text-sm text-muted-foreground">
            Thank you for your patience and understanding.
          </p>
        </div>
      </div>
    </div>
  );
}
