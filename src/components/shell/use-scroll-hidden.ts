"use client";
import { useEffect, useState } from "react";

/** True while the page is being scrolled down, so a floating bar can slide away; it returns on scroll up. */
export function useScrollHidden() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      // Small movements (touch jitter, rubber-banding) are ignored.
      if (Math.abs(y - last) < 8) return;
      setHidden(y > last && y > 80);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return hidden;
}
