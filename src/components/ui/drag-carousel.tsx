import * as React from "react";
import { cn } from "@/lib/utils";

interface DragCarouselProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

interface DragCarouselContentProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

interface DragCarouselItemProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

const DragCarousel = React.forwardRef<HTMLDivElement, DragCarouselProps>(
  ({ className, children, ...props }, ref) => {
    const scrollRef = React.useRef<HTMLDivElement>(null);
    const [isDragging, setIsDragging] = React.useState(false);
    const [startX, setStartX] = React.useState(0);
    const [scrollLeft, setScrollLeft] = React.useState(0);

    const handleMouseDown = (e: React.MouseEvent) => {
      if (!scrollRef.current) return;
      setIsDragging(true);
      setStartX(e.pageX - scrollRef.current.offsetLeft);
      setScrollLeft(scrollRef.current.scrollLeft);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    const handleMouseLeave = () => {
      setIsDragging(false);
    };

    const handleMouseMove = (e: React.MouseEvent) => {
      if (!isDragging || !scrollRef.current) return;
      e.preventDefault();
      const x = e.pageX - scrollRef.current.offsetLeft;
      const walk = (x - startX) * 1.5;
      scrollRef.current.scrollLeft = scrollLeft - walk;
    };

    return (
      <div
        ref={ref}
        className={cn("relative w-full", className)}
        {...props}
      >
        <div
          ref={scrollRef}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          onMouseMove={handleMouseMove}
          className={cn(
            "flex gap-4 overflow-x-auto scrollbar-hide scroll-smooth snap-x snap-mandatory",
            isDragging ? "cursor-grabbing" : "cursor-grab",
            "select-none"
          )}
          style={{
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
          }}
        >
          {children}
        </div>
      </div>
    );
  }
);
DragCarousel.displayName = "DragCarousel";

const DragCarouselItem = React.forwardRef<HTMLDivElement, DragCarouselItemProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn("flex-shrink-0 snap-start", className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);
DragCarouselItem.displayName = "DragCarouselItem";

export { DragCarousel, DragCarouselItem };
