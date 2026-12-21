"use client";
/** SuperCreators' own Meta Pixel: PageView on every SuperCreators page view (SPA-aware). */
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { PLATFORM_PIXEL_ID, initPlatformPixel, track } from "@/lib/metaPixel";

// Only SuperCreators' own pages — creator stores/courses use the creator's pixel.
const OWN = [/^\/$/, /^\/(signup|login|dashboard|admin|studio|terms|privacy|contact|disclaimer|instagram-data-deletion)(\/|$)/];

export default function PlatformPixel() {
  const path = usePathname() || "/";
  useEffect(() => {
    if (!PLATFORM_PIXEL_ID || !OWN.some((r) => r.test(path))) return;
    track(initPlatformPixel(), "PageView");
  }, [path]);
  return null;
}
