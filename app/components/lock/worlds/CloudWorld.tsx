"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Columns2, FlipHorizontal2, Pause, Search, Timer } from "lucide-react";
import type { LockProduct } from "@/lib/data/lock";
import { usePrefersReducedMotion } from "../../../hooks/usePrefersReducedMotion";
import WorldInfo from "../WorldInfo";
import { useParallax, useSequence, useTyped } from "../hooks";
import "./cloud.css";

/**
 * LockCloud 的世界：浅色的档案页上放着一台始终深色的播放器。
 * 节拍尺按 LockCloud 的画法重写（16 拍窗口、播放头在 30% 处、数到 1 和 5 的刻度更高），跟着一条模拟的拍点时间轴走；
 * 镜像、并排、节拍器三个按钮是真的。画面里跳舞的是队里画的 Lucky Locker。
 */

const BEAT = 60 / 104;
const SEARCHES = ["穿蓝色队服", "舞台上的大合照", "比赛候场"];
const CHIPS = ["舞台上的大合照", "比赛候场", "团建聚餐", "穿蓝色队服"];
// 动图不过 OSS 图片处理（会被转成静态 webp），直接取原文件
const move = (n: number) => `/images/lock/move-${n}.gif`;

function BeatRuler({ running, onBeat }: { running: boolean; onBeat: (beat: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const beatRef = useRef(onBeat);
  useEffect(() => { beatRef.current = onBeat; }, [onBeat]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const accent = getComputedStyle(element).getPropertyValue("--cl-stage-accent").trim() || "#7aa2ff";
    let width = 0, height = 46, frame = 0, last = -1;
    const started = performance.now();
    const size = () => {
      // 宽屏下整个世界被 zoom 放大，画布分辨率跟着放大才不会糊
      const ratio = Math.min(devicePixelRatio * (element.currentCSSZoom ?? 1), 3);
      width = element.clientWidth;
      height = element.clientHeight;
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const draw = (now: number) => {
      const time = (now - started) / 1000 + 8 * BEAT;
      const span = 16 * BEAT;
      const head = width * 0.3;
      const x = (at: number) => head + (at - time) / span * width;
      context.clearRect(0, 0, width, height);
      context.font = "500 10px ui-monospace, Consolas, monospace";
      const current = Math.floor(time / BEAT);
      for (let beat = current - 6; beat <= current + 13; beat++) {
        const at = beat * BEAT;
        const bx = x(at);
        if (bx < -12 || bx > width + 12) continue;
        const count = (beat % 8 + 8) % 8 + 1;
        const one = count === 1;
        const tall = one ? 22 : count === 5 ? 15 : 10;
        context.globalAlpha = at < time ? 0.45 : 1;
        context.fillStyle = one ? accent : count === 5 ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.45)";
        context.fillRect(Math.round(bx) - (one ? 1 : 0.5), height - 6 - tall, one ? 2 : 1, tall);
        context.fillStyle = one ? accent : "rgba(255,255,255,0.5)";
        context.fillText(String(count), bx + (one ? 8 : 6), height - 7);
        if (one) { context.fillStyle = "rgba(255,255,255,0.55)"; context.fillText(String(Math.floor(beat / 8) + 1), bx + 3, 9); }
      }
      // 踩拍：命中的那一拍上方闪一个 0.18 秒内淡出的圆点
      const since = time - current * BEAT;
      if (since < 0.18) {
        const one = current % 8 === 0;
        context.globalAlpha = (1 - since / 0.18) * (one ? 0.9 : 0.55);
        context.fillStyle = one ? accent : "#ffffff";
        context.beginPath();
        context.arc(x(current * BEAT), height - 6 - (one ? 24 : 12), one ? 3.5 : 2.5, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      context.fillStyle = "rgba(255,255,255,0.9)";
      context.fillRect(Math.round(head) - 0.5, 2, 1, height - 4);
      if (current !== last) { last = current; beatRef.current(current); }
      if (running) frame = requestAnimationFrame(draw);
    };
    const observer = new ResizeObserver(() => { size(); if (!running) draw(performance.now()); });
    observer.observe(element);
    size();
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [running]);

  return <canvas ref={canvas} className="cl-ruler" aria-hidden />;
}

export default function CloudWorld({ product, active }: { product: LockProduct; active: boolean }) {
  const reduced = usePrefersReducedMotion();
  const scene = useParallax<HTMLDivElement>(active);
  // 自动演示：原样 → 镜像 → 并排；用户点过按钮后以用户为准
  const demo = useSequence(active, [3800, 3800, 5200], reduced ? 0 : undefined);
  const [manual, setManual] = useState<{ mirror: boolean; compare: boolean } | null>(null);
  const mirror = manual ? manual.mirror : demo === 1;
  const compare = manual ? manual.compare : demo === 2;
  const [metronome, setMetronome] = useState(true);
  const [beat, setBeat] = useState(0);
  const query = useSequence(active, [4600, 4600, 4600], reduced ? 0 : undefined);
  const typed = useTyped(SEARCHES[query], active && !reduced, 110);
  const count = beat % 8 + 1;
  const seconds = Math.floor(beat * BEAT) % 48;

  return (
    <div className="lk-w cl" data-flip="true" data-active={active}>
      <WorldInfo product={product} />
      <div ref={scene} className="lk-w-scene cl-scene" style={{ "--px": 0, "--py": 0 } as CSSProperties}>
        <div className="cl-search" aria-hidden>
          <Search />
          <span className="cl-search-text">{reduced ? SEARCHES[0] : typed}<i /></span>
          <span className="cl-search-chips">{CHIPS.map((chip) => <span key={chip}>{chip}</span>)}</span>
        </div>

        <div className="cl-player" data-compare={compare}>
          <div className="cl-video">
            <div className="cl-frame" data-mirror={mirror}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={move(3)} alt="" width={240} height={240} loading="lazy" decoding="async" />
              {compare && <span className="cl-frame-tag">A</span>}
            </div>
            {compare && (
              <div className="cl-frame cl-frame-b" data-mirror={mirror}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={move(8)} alt="" width={240} height={240} loading="lazy" decoding="async" />
                <span className="cl-frame-tag">B</span>
              </div>
            )}
            <span className="cl-toast" key={`${mirror}-${compare}`}>{compare ? "已按音乐对齐" : mirror ? "镜像" : "1×"}</span>
          </div>

          <div className="cl-controls">
            <div className="cl-ruler-row" data-show={metronome}>
              <BeatRuler running={active && !reduced && metronome} onBeat={setBeat} />
              <div className="cl-count" aria-hidden>
                <small>第 {Math.floor(beat / 8) % 9 + 1} 个八拍</small>
                <b data-one={count === 1}>{count}</b>
              </div>
            </div>
            <div className="cl-progress" aria-hidden><i style={{ width: `${(seconds / 48) * 100}%` }} /></div>
            <div className="cl-buttons">
              <span className="cl-icon" aria-hidden><Pause /></span>
              <span className="cl-time" aria-hidden>0:{String(seconds).padStart(2, "0")} <i>/ 0:48</i></span>
              <span className="cl-spacer" />
              <span className="cl-speed" aria-hidden>1×</span>
              <button type="button" className="cl-icon" aria-pressed={mirror} aria-label="镜像（演示）" title="镜像"
                onClick={() => setManual({ mirror: !mirror, compare })}><FlipHorizontal2 /></button>
              <button type="button" className="cl-icon" aria-pressed={compare} aria-label="并排对比（演示）" title="并排"
                onClick={() => setManual({ mirror, compare: !compare })}><Columns2 /></button>
              <button type="button" className="cl-icon" aria-pressed={metronome} aria-label="节拍器（演示）" title={metronome ? "隐藏节拍器" : "显示节拍器"}
                onClick={() => setMetronome(!metronome)}><Timer /></button>
            </div>
          </div>
        </div>

        <div className="cl-activity" aria-hidden>
          <div className="cl-cover">
            {[2, 11, 14].map((n) => (
              // eslint-disable-next-line @next/next/no-img-element
              <span key={n}><img src={move(n)} alt="" width={240} height={240} loading="lazy" decoding="async" /></span>
            ))}
          </div>
          <div className="cl-activity-meta">
            <p className="cl-date"><b>14</b><small>11月</small></p>
            <div>
              <p className="cl-activity-title">例训</p>
              <p className="cl-activity-sub">周六 · 32 张照片、3 段视频</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
