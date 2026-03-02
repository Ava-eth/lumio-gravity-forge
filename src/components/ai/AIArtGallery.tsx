import { useState, useRef, useCallback } from "react";
import { Download, Image, ZoomIn, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface GeneratedImage {
  id: string;
  name: string;
  svg: string;
  dataUrl?: string;
}

interface AIArtGalleryProps {
  images: GeneratedImage[];
  onImagesConverted?: (images: GeneratedImage[]) => void;
}

/**
 * Renders AI-generated SVG artwork in chat with preview, PNG conversion, and download.
 */
export function AIArtGallery({ images, onImagesConverted }: AIArtGalleryProps) {
  const [converting, setConverting] = useState<Record<string, boolean>>({});
  const [converted, setConverted] = useState<Record<string, string>>({});
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const svgToPng = useCallback(async (svg: string, width = 512, height = 512): Promise<string> => {
    return new Promise((resolve, reject) => {
      const canvas = canvasRef.current || document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas context not available"));

      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new window.Image();
      img.onload = () => {
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Failed to render SVG"));
      };
      img.src = url;
    });
  }, []);

  const handleConvertOne = useCallback(async (image: GeneratedImage) => {
    if (converted[image.id]) return;
    setConverting(prev => ({ ...prev, [image.id]: true }));
    try {
      const dataUrl = await svgToPng(image.svg);
      setConverted(prev => ({ ...prev, [image.id]: dataUrl }));
      image.dataUrl = dataUrl;
      onImagesConverted?.([image]);
    } catch (e) {
      console.error("SVG→PNG conversion failed:", e);
    } finally {
      setConverting(prev => ({ ...prev, [image.id]: false }));
    }
  }, [converted, svgToPng, onImagesConverted]);

  const handleConvertAll = useCallback(async () => {
    const unconverted = images.filter(img => !converted[img.id]);
    if (unconverted.length === 0) return;
    for (const img of unconverted) {
      await handleConvertOne(img);
    }
  }, [images, converted, handleConvertOne]);

  const handleDownloadOne = useCallback(async (image: GeneratedImage) => {
    let dataUrl = converted[image.id];
    if (!dataUrl) {
      await handleConvertOne(image);
      dataUrl = converted[image.id] || image.dataUrl;
    }
    if (!dataUrl) return;
    const idx = images.indexOf(image);
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${idx}.png`;
    a.click();
  }, [converted, handleConvertOne, images]);

  const handleDownloadAll = useCallback(async () => {
    await handleConvertAll();
    // Download individually with sequential naming
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      const dataUrl = converted[img.id] || img.dataUrl;
      if (dataUrl) {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = `${i}.png`;
        a.click();
        // Small delay between downloads
        await new Promise(r => setTimeout(r, 200));
      }
    }
  }, [images, converted, handleConvertAll]);

  if (!images || images.length === 0) return null;

  const allConverted = images.every(img => converted[img.id]);

  return (
    <div className="mt-3 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-white/80">
          <Image className="w-4 h-4 text-orange-400" />
          <span>Generated Art ({images.length} image{images.length !== 1 ? "s" : ""})</span>
        </div>
        <div className="flex gap-2">
          {!allConverted && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleConvertAll}
              className="h-7 text-xs text-white/60 hover:text-white hover:bg-white/10"
            >
              Convert All to PNG
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDownloadAll}
            className="h-7 text-xs text-orange-400 hover:text-orange-300 hover:bg-orange-500/10"
          >
            <Download className="w-3 h-3 mr-1" />
            Download All
          </Button>
        </div>
      </div>

      {/* Grid */}
      <div className={cn(
        "grid gap-3",
        images.length === 1 ? "grid-cols-1 max-w-[300px]" :
        images.length === 2 ? "grid-cols-2 max-w-[500px]" :
        "grid-cols-2 sm:grid-cols-3 max-w-[600px]"
      )}>
        {images.map((image, idx) => {
          const isConverting = converting[image.id];
          const pngUrl = converted[image.id];

          return (
            <div
              key={image.id}
              className="relative group rounded-xl border border-white/10 bg-black/30 overflow-hidden"
            >
              {/* SVG Preview */}
              <div
                className="aspect-square w-full bg-white/5 flex items-center justify-center cursor-pointer"
                onClick={() => setPreviewIdx(previewIdx === idx ? null : idx)}
                dangerouslySetInnerHTML={{ __html: image.svg }}
              />

              {/* Overlay controls */}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPreviewIdx(idx)}
                  className="h-8 w-8 p-0 text-white hover:bg-white/20 rounded-full"
                >
                  <ZoomIn className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDownloadOne(image)}
                  disabled={isConverting}
                  className="h-8 w-8 p-0 text-white hover:bg-white/20 rounded-full"
                >
                  {isConverting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                </Button>
              </div>

              {/* Index label */}
              <div className="absolute top-2 left-2 bg-black/60 rounded px-1.5 py-0.5 text-[10px] text-white/70 font-mono">
                {idx}.png
              </div>

              {/* Converted badge */}
              {pngUrl && (
                <div className="absolute top-2 right-2 bg-green-500/80 rounded-full p-0.5">
                  <Check className="w-3 h-3 text-white" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Expanded preview */}
      {previewIdx !== null && images[previewIdx] && (
        <div
          className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center p-8 cursor-pointer"
          onClick={() => setPreviewIdx(null)}
        >
          <div
            className="max-w-[80vmin] max-h-[80vmin] bg-white rounded-2xl p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="w-full h-full"
              dangerouslySetInnerHTML={{ __html: images[previewIdx].svg }}
            />
            <div className="mt-3 flex items-center justify-between">
              <span className="text-sm font-mono text-gray-500">{previewIdx}.png</span>
              <Button
                size="sm"
                onClick={() => handleDownloadOne(images[previewIdx!])}
                className="bg-orange-500 hover:bg-orange-600 text-white"
              >
                <Download className="w-3 h-3 mr-1" /> Download PNG
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden canvas for conversion */}
      <canvas ref={canvasRef} className="hidden" width={512} height={512} />
    </div>
  );
}
