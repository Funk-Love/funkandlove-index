"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type { LockProduct } from "@/lib/data/lock";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { useWorldFit } from "./useWorldFit";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * 一扇门。整屏舞台 sticky 住，滚动把两扇门从双竖线处拉开，露出后面的产品世界。
 * 字标在门缝处断开：左门「Lock」，右门是后缀。
 * children 拿到 active：门开到能看见里面时才为 true，世界里的循环动画只在这时跑。
 */
export default function Chapter({ product, index, total, onEnter, children }: {
  product: LockProduct;
  index: number;
  total: number;
  onEnter: (id: string) => void;
  children: (active: boolean) => ReactNode;
}) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(false);
  const reduced = usePrefersReducedMotion();
  // 竖向排时把界面缩影装进文字上方剩下的空间
  useWorldFit(root);

  useGSAP(() => {
    const section = root.current;
    if (!section) return;
    // 当前章节：给导轨和整页强调色用
    ScrollTrigger.create({
      trigger: section, start: "top 55%", end: "bottom 55%",
      onToggle: (self) => { if (self.isActive) onEnter(product.id); },
    });
    if (reduced) {
      ScrollTrigger.create({ trigger: section, start: "top 80%", end: "bottom 20%", onToggle: (self) => setActive(self.isActive) });
      return;
    }
    // 门走近时，两道竖线先长满（合上的锁）
    ScrollTrigger.create({
      trigger: section, start: "top 75%", end: "bottom top",
      onToggle: (self) => { section.dataset.near = String(self.isActive); },
    });
    const travel = () => window.innerHeight * 0.85;
    const doorL = section.querySelector(".lk-door-l");
    const doorR = section.querySelector(".lk-door-r");
    const timeline = gsap.timeline({
      defaults: { ease: "power2.inOut", duration: 1 },
      scrollTrigger: {
        trigger: section, start: "top top", end: () => `+=${travel()}`, scrub: 0.5, invalidateOnRefresh: true,
        onUpdate: (self) => setActive(self.progress > 0.22),
        onLeaveBack: () => setActive(false),
      },
    });
    timeline
      .fromTo(doorL, { xPercent: 0 }, { xPercent: -106 }, 0)
      .fromTo(doorR, { xPercent: 0 }, { xPercent: 106 }, 0)
      // 字比门走得快一点，拉出层次
      .fromTo(section.querySelector(".lk-door-l .lk-door-word"), { x: 0 }, { x: () => -window.innerWidth * 0.06 }, 0)
      .fromTo(section.querySelector(".lk-door-r .lk-door-word"), { x: 0 }, { x: () => window.innerWidth * 0.06 }, 0)
      .fromTo(section.querySelector(".lk-world"), { scale: 1.07 }, { scale: 1, ease: "power2.out" }, 0)
      .fromTo(section.querySelector(".lk-world-veil"), { opacity: 0.55 }, { opacity: 0, ease: "power1.out" }, 0);
    // 离开这一节后停掉里面的循环
    ScrollTrigger.create({ trigger: section, start: "top bottom", end: "bottom top", onLeave: () => setActive(false), onLeaveBack: () => setActive(false) });
  }, { scope: root, dependencies: [reduced], revertOnUpdate: true });

  return (
    <section id={`lock-${product.id}`} ref={root} className="lk-chapter" data-still={reduced}
      style={{ "--accent": product.accent } as CSSProperties} aria-labelledby={`lock-${product.id}-title`}>
      <div className="lk-stage">
        <h2 id={`lock-${product.id}-title`} className="sr-only">Lock{product.suffix}：{product.role}</h2>
        <div className="lk-world">{children(active)}</div>
        <div className="lk-world-veil" aria-hidden />
        <div className="lk-door lk-door-l" aria-hidden>
          <span className="lk-door-meta lk-mono"><em>{String(index + 1).padStart(2, "0")}</em> / {String(total).padStart(2, "0")}</span>
          <span className="lk-door-word">Lock</span>
        </div>
        <div className="lk-door lk-door-r" aria-hidden>
          <span className="lk-door-word">{product.suffix}</span>
          <span className="lk-door-meta">{product.role}</span>
        </div>
      </div>
    </section>
  );
}
