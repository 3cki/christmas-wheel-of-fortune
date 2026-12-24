import { type RefObject, useEffect } from "react";

/** Keeps the canvas as sharp as the screen and repaints it when it is resized. */
export function useSheet(canvasRef: RefObject<HTMLCanvasElement | null>, paint: () => void) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => {
      const size = Math.round(canvas.clientWidth * window.devicePixelRatio);
      if (size === 0) return;
      canvas.width = size;
      canvas.height = size;
      paint();
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [canvasRef, paint]);
}
