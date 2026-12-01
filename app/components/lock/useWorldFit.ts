"use client";

import { useLayoutEffect, type RefObject } from "react";

/**
 * 竖向排（文字在下、界面缩影在上）时，把界面缩影装进文字上面剩下的那块地方。
 *
 * 每个缩影有一个「最小画布」（CSS 变量 --fit-w / --fit-h，默认 350×300）：缩影的版式只需要在不小于它的画布上成立。
 * 这里量出可用的格子，画布小于最小值就整体缩小（zoom），大于就把画布放大到占满格子（放大有上限，和世界的整体放大合起来不超过 1.3 倍）；
 * 所以不管手机多矮、平板多大，缩影都是完整的，不会被文字压住，也不会缩在一角。
 * 横向排时不介入，把之前写上的样式清掉。
 */
export function useWorldFit(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const section = root.current;
    const world = section?.querySelector<HTMLElement>(".lk-w");
    const scene = world?.querySelector<HTMLElement>(".lk-w-scene");
    const info = world?.querySelector<HTMLElement>(".lk-w-info");
    if (!world || !scene || !info) return;
    const fit = () => {
      const style = getComputedStyle(world);
      if (style.getPropertyValue("--lk-w-stacked").trim() !== "1") {
        scene.style.removeProperty("width");
        scene.style.removeProperty("height");
        scene.style.removeProperty("zoom");
        return;
      }
      const number = (value: string) => Number.parseFloat(value) || 0;
      const cellW = world.clientWidth - number(style.paddingLeft) - number(style.paddingRight);
      const cellH = world.clientHeight - number(style.paddingTop) - number(style.paddingBottom) - number(style.rowGap) - info.offsetHeight;
      if (cellW <= 0 || cellH <= 0) return;
      const sceneStyle = getComputedStyle(scene);
      const minW = number(sceneStyle.getPropertyValue("--fit-w")) || 350;
      const minH = number(sceneStyle.getPropertyValue("--fit-h")) || 300;
      // 世界本身已经整体放大过的（平板），缩影就不再放大，把多出来的地方留给画布，否则卡片会大到互相遮住
      const cap = Math.max(1, 1.3 / (number(style.zoom) || 1));
      const zoom = Math.min(cap, Math.max(0.5, Math.min(cellW / minW, cellH / minH)));
      // 画布是被高度卡住的时候会变得很扁；缩影可以用 --fit-max-ratio 限制画布的宽高比，多出来的宽度留白（缩影居中）
      const height = cellH / zoom;
      const ratio = number(sceneStyle.getPropertyValue("--fit-max-ratio"));
      const width = ratio ? Math.min(cellW / zoom, height * ratio) : cellW / zoom;
      scene.style.width = `${width.toFixed(1)}px`;
      scene.style.height = `${height.toFixed(1)}px`;
      scene.style.setProperty("zoom", zoom.toFixed(4));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(world);
    observer.observe(info);
    return () => observer.disconnect();
  }, [root]);
}
