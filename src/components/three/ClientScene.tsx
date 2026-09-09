import { lazy, Suspense, useEffect, useState } from "react";

const PrinterScene = lazy(() => import("./PrinterScene"));

/**
 * Renders the 3D scene only in the browser (never during server rendering)
 * and skips it entirely when the visitor prefers reduced motion.
 */
export function ClientScene({ className }: { className?: string }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.requestAnimationFrame(() => setReady(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  if (!ready) return null;

  return (
    <div className={className}>
      <Suspense fallback={null}>
        <PrinterScene />
      </Suspense>
    </div>
  );
}
