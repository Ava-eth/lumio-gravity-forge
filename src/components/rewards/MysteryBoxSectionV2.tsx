import { motion } from 'framer-motion';
import { Gift, Clock } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

interface MysteryBoxSectionProps {
  walletAddress: string | null;
}

export function MysteryBoxSectionV2({ walletAddress }: MysteryBoxSectionProps) {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold flex items-center gap-3">
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <Gift className="w-8 h-8 text-lumio-primary" />
            </motion.div>
            Mystery Boxes
          </h2>
          <p className="text-muted-foreground mt-1">
            Test your luck and win amazing rewards!
          </p>
        </div>
      </div>

      {/* Coming Soon Card */}
      <Card className="border-lumio-primary/30 bg-gradient-to-br from-lumio-primary/5 to-lumio-secondary/5">
        <CardContent className="py-16 text-center">
          <motion.div
            className="mx-auto w-24 h-24 rounded-2xl bg-gradient-to-br from-lumio-primary/20 to-lumio-secondary/20 flex items-center justify-center mb-6"
            animate={{ 
              scale: [1, 1.05, 1],
              rotate: [0, 5, -5, 0]
            }}
            transition={{ duration: 3, repeat: Infinity }}
          >
            <Gift className="w-12 h-12 text-lumio-primary" />
          </motion.div>
          
          <h3 className="text-2xl font-bold mb-2">Coming Soon!</h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-6">
            Mystery Boxes are being prepared with amazing rewards. 
            Stay tuned for the big reveal!
          </p>
          
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-lumio-primary/10 border border-lumio-primary/20">
            <Clock className="w-4 h-4 text-lumio-primary" />
            <span className="text-sm font-medium text-lumio-primary">Under Development</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
