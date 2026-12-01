"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { usePageTransition } from "./context";

/**
 * 站内跨页面的链接：点击走过场（合门、换页、开门）。
 * 带修饰键或中键点击时保持浏览器默认行为（新标签页打开等）。
 * 不用 Link 自带的进视野即预取：预取统一由 PageTransition 在当前页面空闲后做。
 */
export default function TransitionLink({ href, onClick, ...rest }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const { go } = usePageTransition();
  return (
    <Link
      {...rest}
      href={href}
      prefetch={false}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        go(href);
      }}
    />
  );
}
