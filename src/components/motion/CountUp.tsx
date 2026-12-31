"use client";
import { useEffect, useState } from "react";

const LASTS_MS = 900;
const easeOut = (t: number) => 1 - (1 - t) ** 4;

/** A number that counts up from zero when it appears. */
export function CountUp({ to }: { to: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(to);
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const share = Math.min(1, Math.max(0, now - start) / LASTS_MS);
      setShown(Math.round(easeOut(share) * to));
      if (share < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <>{shown}</>;
}
