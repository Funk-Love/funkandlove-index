"use client";

import { useEffect } from "react";

/**
 * 带着锚点进首页时(从子页面点「队伍」「历史」回来,或直接打开 /#team),落到对应的段。
 * 手机端的各段在水合后才渲染,浏览器自带的锚点定位赶不上,所以统一在这里补一次。
 * 瞬时定位、不做动画;定位后把地址里的锚点去掉,之后刷新不会再被拉回去。
 */
export function useHashOnMount() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView({ behavior: "instant", block: "start" });
      window.history.replaceState(null, "", window.location.pathname);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
}
