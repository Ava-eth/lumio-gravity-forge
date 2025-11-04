import { useState } from 'react';
import { Play, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';

interface FloatingVideoButtonProps {
  videoUrl?: string;
  onOpenVideoPanel?: () => void;
}

export default function FloatingVideoButton({ videoUrl, onOpenVideoPanel }: FloatingVideoButtonProps) {
  const [showVideoDialog, setShowVideoDialog] = useState(false);

  const handleClick = () => {
    if (onOpenVideoPanel) {
      // If there's a callback to open the video panel, use it
      onOpenVideoPanel();
    } else if (videoUrl) {
      // Otherwise show video in dialog
      setShowVideoDialog(true);
    }
  };

  return (
    <>
      {/* Floating Button */}
      <div className="fixed bottom-8 right-8 z-50 group">
        <Button
          onClick={handleClick}
          size="lg"
          className="h-16 w-16 rounded-full shadow-2xl hover:scale-110 transition-transform duration-200 bg-gradient-to-br from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
          aria-label="Open class video"
        >
          <Play className="h-8 w-8 fill-current" />
        </Button>
        
        {/* Tooltip */}
        <div className="absolute bottom-full right-0 mb-2 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap pointer-events-none">
          Open Class Video
          <div className="absolute top-full right-6 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900"></div>
        </div>
      </div>

      {/* Video Dialog (fallback if no panel callback provided) */}
      {videoUrl && (
        <Dialog open={showVideoDialog} onOpenChange={setShowVideoDialog}>
          <DialogContent className="max-w-4xl w-full p-0">
            <div className="relative aspect-video bg-black">
              <Button
                onClick={() => setShowVideoDialog(false)}
                variant="ghost"
                size="icon"
                className="absolute top-2 right-2 z-10 bg-black/50 hover:bg-black/70 text-white"
              >
                <X className="h-4 w-4" />
              </Button>
              
              <iframe
                src={videoUrl}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
