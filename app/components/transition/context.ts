"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";

export interface PageTransitionApi {
  /** 带过场跳到另一个页面。目标就是当前页面（只换锚点）时直接交给路由 */
  go: (href: string) => void;
  /** 页面告诉过场：这一页已经可以亮相 */
  ready: (path: string) => void;
  subscribe: (listener: () => void) => () => void;
  /** 门是不是还挡着页面（正在合上，或合着等页面就绪） */
  covered: () => boolean;
}

export const PageTransitionContext = createContext<PageTransitionApi>({
  go: (href) => { window.location.href = href; },
  ready: () => {},
  subscribe: () => () => {},
  covered: () => false,
});

export const usePageTransition = () => useContext(PageTransitionContext);

/** 门还挡着时为 true。页面的入场动画等它变成 false 再播，不然会在门后面白播一遍 */
export function usePageCovered() {
  const api = usePageTransition();
  return useSyncExternalStore(api.subscribe, api.covered, api.covered);
}

/** 页面就绪后通知过场开门。等两帧，让首屏先画出来 */
export function useRouteReady(path: string, isReady = true) {
  const { ready } = usePageTransition();
  useEffect(() => {
    if (!isReady) return;
    let second = 0;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => ready(path)); });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [isReady, path, ready]);
}
