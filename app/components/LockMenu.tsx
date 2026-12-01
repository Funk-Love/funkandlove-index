"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { LOCK_PRODUCTS } from "@/lib/data/lock";
import TransitionLink from "./transition/TransitionLink";
import "./lock-menu.css";

const MODELS_ID = "lock-models";

/**
 * 导航里的「工坊」：本身是去工坊页的链接；指针悬停或键盘聚焦时展开产品菜单，各产品直接新标签页打开。
 * 菜单始终是 Lock 家族的深色，纸面导航和深色导航上都一样。
 * 悬停有一小段进入、离开延迟，指针斜着划过不会误开误关；Esc 收起并把焦点还给链接。
 * 展开只认指针的真实移动，所以点「工坊」换页后菜单不会在新页面上自己弹开。
 */
export default function LockMenu({ path, current, className, children }: {
  path: string;
  current: boolean;
  className: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // 第一次有打开的意图之前，面板是 display:none：隐藏但参与排版的字标会让浏览器在首页首屏就去取 Fraunces
  const [armed, setArmed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  /** 已经排了一次「展开」，指针继续移动时不用重排 */
  const opening = useRef(false);
  const later = (next: boolean, delay: number) => {
    if (next) setArmed(true);
    window.clearTimeout(timer.current);
    opening.current = next;
    timer.current = window.setTimeout(() => { opening.current = false; setOpen(next); }, delay);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <div
      ref={box}
      className="lock-menu"
      data-open={open}
      data-armed={armed}
      // 只认指针真的在动：换页后链接刚好出现在不动的指针下面，不该自己弹开
      onPointerMove={(event) => {
        if (event.pointerType === "touch" || open || opening.current || !(event.movementX || event.movementY)) return;
        later(true, 70);
      }}
      onPointerLeave={() => later(false, 170)}
      onFocus={() => later(true, 0)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) later(false, 0); }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        later(false, 0);
        box.current?.querySelector<HTMLElement>(".lock-menu-trigger")?.focus();
      }}
    >
      <TransitionLink href={path} aria-current={current ? "page" : undefined} aria-haspopup="true" aria-expanded={open}
        className={`lock-menu-trigger ${className}`} onClick={() => later(false, 0)}>
        {children}
      </TransitionLink>

      <div className="lock-menu-panel" inert={!open}>
        <div className="lock-menu-card">
          <p className="lock-menu-head"><span>产品</span><span>{String(LOCK_PRODUCTS.length).padStart(2, "0")}</span></p>
          <ul>
            {LOCK_PRODUCTS.map((product, index) => (
              <li key={product.id}>
                <a className="lock-menu-row" href={product.url} target="_blank" rel="noopener noreferrer"
                  style={{ "--accent": product.accent, "--i": index } as CSSProperties}>
                  <span className="lock-menu-bars" aria-hidden />
                  <span className="lockmark"><i>Lock</i><b>{product.suffix}</b></span>
                  {product.status && <span className="lock-menu-tag">{product.status}</span>}
                  <span className="lock-menu-role">{product.role}</span>
                  <ArrowUpRight aria-hidden strokeWidth={2.2} />
                </a>
              </li>
            ))}
          </ul>
          <TransitionLink className="lock-menu-foot" href={`${path}#${MODELS_ID}`} style={{ "--i": LOCK_PRODUCTS.length } as CSSProperties}
            onClick={(event) => {
              later(false, 0);
              // 已经在工坊页：直接滚过去，不走过场
              const target = current ? document.getElementById(MODELS_ID) : null;
              if (!target) return;
              event.preventDefault();
              target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
            }}>
            <span>开放模型</span>
            <small>Scooby、Campbell</small>
            <ArrowRight aria-hidden strokeWidth={2.2} />
          </TransitionLink>
        </div>
      </div>
    </div>
  );
}
