"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import MusicProvider from "./components/music/MusicProvider";
import PageTransition from "./components/transition/PageTransition";

/**
 * 全站共享的客户端上下文，挂在根布局里，页面之间跳转时不会重建。
 * - MotionConfig reducedMotion="user"：系统开启「减少动态效果」时，framer 自动跳过 transform 类动画（保留 opacity）。
 * - MusicProvider：音频只有一份，从首页进到其他页面音乐不断。
 * - PageTransition：页面之间的过场（两扇门），以及另一个页面的后台预加载。
 */
export default function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <MusicProvider><PageTransition>{children}</PageTransition></MusicProvider>
    </MotionConfig>
  );
}
