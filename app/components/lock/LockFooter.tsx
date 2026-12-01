"use client";

import { useRef } from "react";
import TransitionLink from "../transition/TransitionLink";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { LOCK_CREW } from "@/lib/data/lock";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * 页尾：一行跟着滚动速度加减速的口号，然后是做这些东西的人。
 * 口号只在页尾进入视野时才动。
 */
export default function LockFooter() {
  const root = useRef<HTMLElement>(null);
  const reduced = usePrefersReducedMotion();

  useGSAP(() => {
    const track = root.current?.querySelector(".lk-marquee-track");
    if (!track || reduced) return;
    const loop = gsap.to(track, { xPercent: -50, duration: 36, ease: "none", repeat: -1, paused: true });
    const speed = gsap.quickTo(loop, "timeScale", { duration: 0.5, ease: "power2.out" });
    let settle: gsap.core.Tween | undefined;
    ScrollTrigger.create({
      trigger: root.current, start: "top bottom", end: "bottom top",
      onToggle: (self) => (self.isActive ? loop.play() : loop.pause()),
      // 滚得越快走得越快，往回滚就倒着走；停下来后回到匀速
      onUpdate: (self) => {
        const velocity = self.getVelocity();
        const direction = velocity < 0 ? -1 : 1;
        speed(direction * gsap.utils.clamp(1, 6, Math.abs(velocity) / 260));
        settle?.kill();
        settle = gsap.delayedCall(0.2, () => speed(direction));
      },
    });
  }, { scope: root, dependencies: [reduced], revertOnUpdate: true });

  const line = (
    <span>
      {[0, 1, 2].map((item) => (
        <span key={item}><i>Lock</i> it, <i>Point</i> it, <i>Groove</i> it!<b aria-hidden /></span>
      ))}
    </span>
  );

  return (
    <footer id="lock-end" ref={root} className="lk-footer">
      <div className="lk-marquee" aria-hidden>
        <div className="lk-marquee-track">{line}{line}</div>
      </div>

      <div className="lk-credits">
        <p className="lk-mono">Funk &amp; Love 宣传与技术部</p>
        <ul>
          {LOCK_CREW.map((name) => <li key={name}><span className="lk-bars" aria-hidden />{name}</li>)}
        </ul>
        <p className="lk-credits-line">本页面与以上产品，均由本部门设计与开发。</p>
      </div>

      <div className="lk-footer-bar">
        <p>© {new Date().getFullYear()} Funk <span className="font-sans font-semibold">&amp;</span> Love. All Rights Reserved.</p>
        <div>
          <TransitionLink href="/">返回首页</TransitionLink>
          <a href="https://beian.miit.gov.cn" target="_blank" rel="noopener noreferrer">浙ICP备2025210475号</a>
        </div>
      </div>
    </footer>
  );
}
