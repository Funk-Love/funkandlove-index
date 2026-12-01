"use client";

import { useSyncExternalStore } from "react";
import MobileView from "./components/mobile/MobileView";
import DesktopView from "./components/desktop/DesktopView";
import BrandMark from "./components/shared/BrandMark";

// Only subscribe to breakpoint changes, not every intermediate resize event.
const subscribeResize = (callback: () => void) => {
  const media = window.matchMedia("(max-width: 767px)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const getIsMobile = () => window.matchMedia("(max-width: 767px)").matches;
// Static HTML cannot know the viewport. CSS shields mobile from the desktop
// snapshot until hydration selects its view; desktop keeps its prerendered content.
const getServerSnapshot = (): boolean | null => null;

/**
 * 入口：仅做断点分发。
 * 移动端 → MobileView，桌面端 → DesktopView。
 * 音乐与 framer 的全局配置在 app/providers.tsx（根布局）里。
 */
export default function Home() {
  const isMobile = useSyncExternalStore(
    subscribeResize,
    getIsMobile,
    getServerSnapshot
  );

  return (
    <div className="responsive-view" data-viewport={isMobile === null ? "pending" : isMobile ? "mobile" : "desktop"}>
      {isMobile === null && <div className="mobile-bootstrap" role="status" aria-label="正在准备页面" aria-busy="true">
        <BrandMark className="w-9 h-9" />
        <span className="font-display text-xl">Funk <span className="font-sans font-semibold">&amp;</span> Love</span>
      </div>}
      {isMobile ? <MobileView /> : <div className="desktop-layout"><DesktopView /></div>}
    </div>
  );
}
