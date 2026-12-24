"use client";

import animationData from "@/public/lottie/snow.json";
import { useEffect, useRef } from "react";

const SnowAnimation = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Dynamic import to avoid SSR issues
    import("lottie-web").then((Lottie) => {
      if (containerRef.current) {
        Lottie.default.loadAnimation({
          container: containerRef.current,
          animationData: animationData,
          // Canvas is much cheaper than SVG for a full-screen loop.
          renderer: "canvas",
          // dpr 1 keeps the canvas at CSS size on Retina screens and TVs.
          rendererSettings: { preserveAspectRatio: "xMidYMid slice", dpr: 1 },
        });
      }
    });
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 pointer-events-none lottie-animation"
    />
  );
};

export default SnowAnimation;
