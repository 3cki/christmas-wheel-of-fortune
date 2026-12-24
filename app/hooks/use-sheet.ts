import { type RefObject, useEffect } from "react";

/** Keeps the canvas as sharp as the screen and repaints it when it is resized. */
export function useSheet(canvasRef: RefObject<HTMLCanvasElement | null>, paint: () => void) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = canvas;
      if (clientWidth === 0 || clientHeight === 0) return;
      canvas.width = Math.round(clientWidth * window.devicePixelRatio);
      canvas.height = Math.round(clientHeight * window.devicePixelRatio);
      paint();
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [canvasRef, paint]);
}
