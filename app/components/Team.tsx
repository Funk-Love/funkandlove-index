"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { oss } from "@/lib/cdn";
import { SITE_CONFIG } from "@/lib/constants";
import SectionHeader from "./ui/SectionHeader";

gsap.registerPlugin(useGSAP);

interface TeamConfig {
  width: number;
  height: number;
  persons: { name: string; contour: [number, number][] }[];
}

interface OutlineData {
  viewBox: string;
  members: { name: string; path: string }[];
}

// 相邻点中点间的二次曲线，消除像素轮廓的小折角；只在数据加载时计算。
function smoothContour(points: [number, number][]) {
  const midpoint = (a: number[], b: number[]) => `${(a[0] + b[0]) / 2},${(a[1] + b[1]) / 2}`;
  return `M${midpoint(points[points.length - 1], points[0])}` +
    points.map((point, i) => `Q${point.join(",")} ${midpoint(point, points[(i + 1) % points.length])}`).join(" ") + "Z";
}

const { teamPhotoSize: PHOTO_SIZE, teamPhotoFocusY: FOCUS_Y } = SITE_CONFIG.images;

/**
 * 铺满整屏的定位盒，等效于 object-fit: cover + object-position: 50% FOCUS_Y。
 * 照片和轮廓 SVG 放进同一个盒子，两者天然对齐，无尺寸监听或滚动计算。
 * 外层 section 高度是 100vh，所以盒子宽度取 max(容器宽, 100vh × 照片宽高比)，高度交给 aspect-ratio；
 * 不要改成 width + max-height 的写法，高度被夹住时盒子会变形，照片和轮廓就错位了。
 */
const COVER_BOX: CSSProperties = {
  aspectRatio: `${PHOTO_SIZE.width} / ${PHOTO_SIZE.height}`,
  width: `max(100%, ${(PHOTO_SIZE.width / PHOTO_SIZE.height) * 100}vh)`,
  left: "50%",
  top: `${FOCUS_Y * 100}%`,
  transform: `translate(-50%, -${FOCUS_Y * 100}%)`,
};

export default function Team() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const [outlines, setOutlines] = useState<OutlineData | null>(null);
  const [activeName, setActiveName] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(SITE_CONFIG.images.teamOutlines, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("轮廓数据加载失败");
        return res.json() as Promise<TeamConfig>;
      })
      .then((config) => {
        const groups = new Map<string, string[]>();
        for (const person of config.persons) {
          if (person.contour.length < 3) continue;
          const paths = groups.get(person.name) ?? [];
          paths.push(smoothContour(person.contour));
          groups.set(person.name, paths);
        }
        setOutlines({
          viewBox: `0 0 ${config.width} ${config.height}`,
          members: [...groups].map(([name, paths]) => ({ name, path: paths.join(" ") })),
        });
      })
      .catch(() => { /* 合照独立显示，轮廓请求失败不阻断页面。 */ });
    return () => controller.abort();
  }, []);

  useGSAP(() => {
    const section = sectionRef.current;
    const label = labelRef.current;
    if (!section || !label) return;
    const mm = gsap.matchMedia();
    mm.add({ fine: "(hover: hover) and (pointer: fine)", reduce: "(prefers-reduced-motion: reduce)", all: "all" }, (context) => {
      const { fine, reduce } = context.conditions!;
      const xTo = gsap.quickTo(label, "x", { duration: .16, ease: "power3.out" });
      const yTo = gsap.quickTo(label, "y", { duration: .16, ease: "power3.out" });
      let positioned = false;
      const position = (x: number, y: number, immediate = false) => {
        x = gsap.utils.clamp(12, Math.max(12, window.innerWidth - 208), x + 18);
        y = gsap.utils.clamp(12, Math.max(12, window.innerHeight - 128), y + 18);
        if (!positioned || reduce || immediate) {
          xTo.tween.pause(); yTo.tween.pause();
          gsap.set(label, { x, y });
        } else { xTo(x); yTo(y); }
        positioned = true;
      };
      const move = (event: PointerEvent) => {
        if (fine && event.pointerType !== "touch") position(event.clientX, event.clientY);
      };
      const leave = () => { positioned = false; xTo.tween.pause(); yTo.tween.pause(); };
      const focus = (event: FocusEvent) => {
        const target = event.target;
        if (!(target instanceof SVGElement) || !target.matches("[data-member]")) return;
        if (fine && !target.matches(":focus-visible")) return;
        const rect = target.getBoundingClientRect();
        position(rect.left + rect.width / 2, rect.top + rect.height / 2, true);
      };
      section.addEventListener("pointermove", move, { passive: true });
      section.addEventListener("pointerleave", leave);
      section.addEventListener("focusin", focus);
      return () => {
        section.removeEventListener("pointermove", move);
        section.removeEventListener("pointerleave", leave);
        section.removeEventListener("focusin", focus);
      };
    });
    const visibility = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setActiveName(null);
    });
    visibility.observe(section);
    return () => { visibility.disconnect(); mm.revert(); };
  }, { scope: sectionRef });

  return (
    <div ref={sectionRef} onPointerLeave={() => setActiveName(null)} className="relative h-screen w-full overflow-hidden bg-stage">
      <div className="absolute" style={COVER_BOX}>
        <Image
          src={oss(SITE_CONFIG.images.teamPhoto)!}
          alt="Funk & Love 团队合照"
          fill
          sizes="100vw"
          loading="eager"
          className="object-cover"
        />
        {outlines && (
          <svg className="absolute inset-0 h-full w-full" viewBox={outlines.viewBox}>
            {outlines.members.map(({ name, path }) => (
              <path key={name} d={path} data-member tabIndex={0} role="img" aria-label={name}
                strokeWidth={2} vectorEffect="non-scaling-stroke"
                className="outline-none cursor-pointer fill-transparent stroke-transparent hover:fill-pop-500/20 hover:stroke-pop-500 focus-visible:fill-pop-500/20 focus-visible:stroke-pop-500 transition-[fill,stroke] duration-150 motion-reduce:transition-none"
                onMouseEnter={() => setActiveName(name)} onMouseLeave={() => setActiveName(null)}
                onFocus={() => setActiveName(name)} onBlur={() => setActiveName(null)} />
            ))}
          </svg>
        )}
      </div>
      <div className="absolute inset-x-0 top-0 h-[42%] bg-gradient-to-b from-stage/85 via-stage/40 to-transparent pointer-events-none" />

      <div className="absolute top-24 left-0 right-0 text-center px-6 pointer-events-none">
        <SectionHeader index={2} eyebrow="team" title="我们的团队" subtitle={outlines ? "将鼠标悬停在成员上查看名字" : undefined} theme="dark" align="center" />
      </div>
      <div ref={labelRef} aria-hidden="true" className={`fixed left-0 top-0 z-50 max-w-48 rounded-sm border border-ink/20 bg-paper px-4 py-2 text-lg font-semibold text-ink shadow-paper-sm pointer-events-none transition-opacity duration-150 motion-reduce:transition-none ${activeName ? "opacity-100" : "opacity-0"}`}>
        {activeName ?? "\u00a0"}
      </div>
    </div>
  );
}
