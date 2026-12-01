"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowUpRight } from "lucide-react";
import { CAMPBELL_MODES, EMBED_LINKS, EMBED_POINTS, type EmbedPoint } from "@/lib/data/lock";
import { useReveal } from "../../hooks/useReveal";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import SectionHeader from "../ui/SectionHeader";
import { useSequence } from "./hooks";
import "./models.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * 开放模型：纸面章节（主站的语言）。
 * 左边两张模型卡，右边一张参数量对分数的散点图，下面是 Campbell 的大小核示意。
 * 图上所有数字都出自两个模型的说明页，日期和口径写在图注里。
 */

const X_MIN = Math.log10(12), X_MAX = Math.log10(24000);
const Y_MIN = 58, Y_MAX = 76;
const X_TICKS: [number, string][] = [[100, "1 亿"], [1000, "10 亿"], [10000, "100 亿"]];
const Y_TICKS = [60, 65, 70, 75];
const SMALL = 50;

/** 参数量（单位百万）写成中文读法 */
const paramsText = (millions: number) => (millions >= 100 ? `${+(millions / 100).toFixed(1)} 亿` : `${millions * 100} 万`);

function Scatter() {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 620, height: 400 });
  const [hover, setHover] = useState<EmbedPoint | null>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      setSize({ width, height: Math.round(Math.max(290, Math.min(560, width * 0.8))) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const pad = { left: 44, right: 16, top: 18, bottom: 40 };
  const plotW = size.width - pad.left - pad.right, plotH = size.height - pad.top - pad.bottom;
  const x = (millions: number) => pad.left + (Math.log10(millions) - X_MIN) / (X_MAX - X_MIN) * plotW;
  const y = (score: number) => pad.top + (Y_MAX - score) / (Y_MAX - Y_MIN) * plotH;
  // 我们的两个点最后画，压在上面
  const points = useMemo(() => [...EMBED_POINTS].sort((a, b) => Number(Boolean(a.ours)) - Number(Boolean(b.ours))), []);

  useGSAP(() => {
    if (reduced) return;
    gsap.from(".lm-dot", {
      scale: 0, opacity: 0, transformOrigin: "50% 50%", duration: 0.5, ease: "back.out(2.4)", stagger: 0.045,
      scrollTrigger: { trigger: box.current, start: "top 78%", once: true },
    });
    gsap.from(".lm-direct", { opacity: 0, y: 6, duration: 0.5, delay: 0.9, stagger: 0.12, scrollTrigger: { trigger: box.current, start: "top 78%", once: true } });
  }, { scope: box, dependencies: [reduced], revertOnUpdate: true });

  // 指针落在图上时取最近的点，命中范围比点本身大
  const pick = (event: React.PointerEvent<SVGSVGElement>) => {
    // 宽屏下整段被 zoom 放大：指针位置是放大后的像素，要换回图内坐标
    const rect = event.currentTarget.getBoundingClientRect();
    const zoom = event.currentTarget.currentCSSZoom ?? 1;
    const px = (event.clientX - rect.left) / zoom, py = (event.clientY - rect.top) / zoom;
    let best: EmbedPoint | null = null, distance = 30;
    for (const point of EMBED_POINTS) {
      const d = Math.hypot(x(point.params) - px, y(point.score) - py);
      if (d < distance) { best = point; distance = d; }
    }
    setHover(best);
  };

  return (
    <figure className="lm-chart">
      <figcaption>
        <p className="lm-chart-title">参数量与得分</p>
        <ul className="lm-legend">
          <li><i data-series="ours" />Funk &amp; Love</li>
          <li><i data-series="others" />其他公开模型</li>
        </ul>
      </figcaption>
      <div ref={box} className="lm-plot">
        <svg width={size.width} height={size.height} role="img" aria-label="中文向量模型的参数量与 MTEB(cmn, v1) 平均分散点图，数据见下方表格"
          onPointerMove={pick} onPointerLeave={() => setHover(null)}>
          {/* 5000 万参数以下的区间：Scooby 在这里面是最高的 */}
          <rect className="lm-band" x={pad.left} y={pad.top} width={x(SMALL) - pad.left} height={plotH} />
          <text className="lm-band-label" x={pad.left + 8} y={pad.top + 16}>5000 万参数以下</text>
          {Y_TICKS.map((tick) => (
            <g key={tick}>
              <line className="lm-grid" x1={pad.left} x2={size.width - pad.right} y1={y(tick)} y2={y(tick)} />
              <text className="lm-tick" x={pad.left - 8} y={y(tick) + 4} textAnchor="end">{tick}</text>
            </g>
          ))}
          {X_TICKS.map(([tick, label]) => (
            <g key={tick}>
              <line className="lm-grid" x1={x(tick)} x2={x(tick)} y1={pad.top} y2={pad.top + plotH} />
              <text className="lm-tick" x={x(tick)} y={pad.top + plotH + 18} textAnchor="middle">{label}</text>
            </g>
          ))}
          <text className="lm-axis" x={size.width - pad.right} y={size.height - 4} textAnchor="end">参数量（对数刻度）</text>
          <text className="lm-axis" x={pad.left} y={10}>MTEB(cmn, v1) 平均分</text>
          {points.map((point) => (
            <circle key={point.name} className="lm-dot" data-series={point.ours ? "ours" : "others"} data-on={hover?.name === point.name}
              cx={x(point.params)} cy={y(point.score)} r={point.ours ? 7 : 5} tabIndex={0} aria-label={`${point.name}，${paramsText(point.params)}参数，${point.score} 分`}
              onFocus={() => setHover(point)} onBlur={() => setHover(null)} />
          ))}
          {/* 只给我们的两个点写名字，其余靠悬停 */}
          {EMBED_POINTS.filter((point) => point.ours).map((point) => (
            <text key={point.name} className="lm-direct" x={x(point.params) + (point.ours === "scooby" ? 12 : 0)} y={y(point.score) + (point.ours === "scooby" ? -12 : 26)}
              textAnchor={point.ours === "scooby" ? "start" : "middle"}>
              {point.name.replace(" Embed v1", "")} <tspan>{point.score}</tspan>
            </text>
          ))}
        </svg>
        {hover && (
          <div className="lm-tip" style={{ left: x(hover.params), top: y(hover.score) } as CSSProperties} data-flip={x(hover.params) > size.width * 0.62}>
            <b>{hover.name}</b>
            <span>{hover.score} 分</span>
            <span>{paramsText(hover.params)}参数</span>
          </div>
        )}
      </div>
      <details className="lm-table">
        <summary>数据表</summary>
        <table>
          <thead><tr><th scope="col">模型</th><th scope="col">参数量</th><th scope="col">平均分</th></tr></thead>
          <tbody>
            {EMBED_POINTS.map((point) => (
              <tr key={point.name} data-ours={Boolean(point.ours)}><th scope="row">{point.name}</th><td>{paramsText(point.params)}</td><td>{point.score.toFixed(2)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** 数字滚到新值 */
function Rolling({ value, digits = 0 }: { value: number; digits?: number }) {
  const node = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useEffect(() => {
    const element = node.current;
    if (!element) return;
    const format = (number: number) => number.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { shown.current = value; element.textContent = format(value); return; }
    const state = { value: shown.current };
    const tween = gsap.to(state, { value, duration: 0.6, ease: "power3.out", onUpdate: () => { shown.current = state.value; element.textContent = format(state.value); } });
    return () => { tween.kill(); };
  }, [value, digits]);
  return <span ref={node}>{value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}</span>;
}

/** 三颗大核（名字取自模型说明页） */
const BIG_CORES = ["ritrieve", "Conan", "Yuan"];
const MODE_NOTES: Record<(typeof CAMPBELL_MODES)[number]["id"], string> = {
  lite: "仅运行小核，输出即 Scooby 向量，可在 CPU 上使用。",
  two: "小核完成全库粗筛，四核联合重排前 100 条。两种模式共用同一向量空间。",
  full: "四核同时运行。小核已建立的索引无需重算。",
};

/** 一颗核：名字、层的示意（一格一层）、层数与输出维度。数字出自模型说明页的 Model details */
function Core({ kind, name, params, layers, dims }: { kind: "little" | "big"; name: string; params: string; layers: number; dims: number }) {
  const columns = kind === "little" ? 2 : 4;
  return (
    <div className={`lm-chip lm-chip-${kind}`}>
      <p className="lm-chip-name"><b>{kind === "little" ? "小核" : "大核"}</b><small>{name} · {params}</small></p>
      <div className="lm-die" style={{ "--cols": columns, "--n": layers } as CSSProperties}>
        {Array.from({ length: layers }, (_, index) => <i key={index} style={{ "--i": index } as CSSProperties} />)}
      </div>
      <p className="lm-chip-facts"><span>{layers} 层</span><span>{dims} 维</span></p>
    </div>
  );
}

function BigLittle() {
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const reduced = usePrefersReducedMotion();
  const auto = useSequence(visible && picked === null, [3200, 3600, 3200], reduced ? 2 : undefined);
  const index = picked ?? auto;
  const mode = CAMPBELL_MODES[index];

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.3 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={root} className="lm-cores" data-mode={mode.id} data-run={visible} data-reveal>
      <div className="lm-cores-head">
        <p className="lm-cores-title">Campbell 大小核架构</p>
        <div className="lm-tabs" role="group" aria-label="运行模式">
          {CAMPBELL_MODES.map((item, order) => (
            <button key={item.id} type="button" aria-pressed={index === order} onClick={() => setPicked(order)}>{item.label}</button>
          ))}
        </div>
      </div>
      <div className="lm-cores-body">
        {/* 结构示意：文本同时送进四颗核；三颗大核的输出经融合层合成 5376 维，小核的 512 维不经融合层，直接拼在最前面 */}
        <div className="lm-arch" aria-hidden>
          <p className="lm-in">输入文本</p>
          <Core kind="little" name="Scooby" params="2700 万" layers={6} dims={512} />
          {BIG_CORES.map((name) => <Core key={name} kind="big" name={name} params="3.3 亿" layers={24} dims={1792} />)}
          <i className="lm-bypass" />
          <p className="lm-fuse"><b>融合层</b><small>5376 × 5376</small></p>
          <p className="lm-out"><span className="lm-out-little">512 维</span><span className="lm-out-big">5376 维</span></p>
        </div>
        <dl className="lm-stats">
          <div><dt>向量维度</dt><dd>{mode.dims}</dd></div>
          <div><dt>检索 nDCG@10</dt><dd><Rolling value={mode.ndcg} digits={2} /></dd></div>
          <div><dt>吞吐（句/秒）</dt><dd data-empty={!mode.speed}>{mode.speed ? <Rolling value={mode.speed} /> : "—"}</dd></div>
        </dl>
      </div>
      {/* 三段说明叠在同一格里，只显示当前的：高度取最长的那段，切换模式时面板不会跳 */}
      <div className="lm-cores-note">
        {CAMPBELL_MODES.map((item) => <p key={item.id} data-on={item.id === mode.id} aria-hidden={item.id !== mode.id}>{MODE_NOTES[item.id]}</p>)}
      </div>
    </div>
  );
}

export default function LockModels() {
  const reveal = useReveal<HTMLElement>();
  return (
    <section id="lock-models" ref={reveal} className="lk-models paper-grain">
      <div className="lm-inner">
        <SectionHeader index={6} eyebrow="open models" title="中文向量模型"
          subtitle="为 LockAI 的检索而构建。Scooby 可在 CPU 上运行；Campbell 以 Scooby 为小核，另配三颗大核。两者均已发布于 Hugging Face。" />

        <div className="lm-grid-2">
          <div className="lm-cards">
            <article className="lm-card" data-reveal>
              <p className="lm-card-name"><span className="lk-bars" aria-hidden /><i>Scooby</i> Embed v1</p>
              <p className="lm-card-score">64.28<small>MTEB(cmn, v1) 平均分</small></p>
              <ul className="lm-card-facts"><li><b>2700 万</b>参数</li><li><b>512</b> 维</li><li>支持 CPU 推理</li></ul>
              <p className="lm-card-claim">截至 2026-11-26，在公开榜单已标注参数量且低于 5000 万的模型中，得分最高。</p>
              <a className="lm-card-link" href={EMBED_LINKS.scooby} target="_blank" rel="noopener noreferrer">在 Hugging Face 查看<ArrowUpRight aria-hidden /></a>
            </article>
            <article className="lm-card" data-reveal>
              <p className="lm-card-name"><span className="lk-bars" aria-hidden /><i>Campbell</i> Embed v1</p>
              <p className="lm-card-score">73.32<small>MTEB(cmn, v1) 平均分</small></p>
              <ul className="lm-card-facts"><li><b>10.3 亿</b>参数</li><li><b>5888</b> 维</li><li>一小核三大核</li></ul>
              <p className="lm-card-claim">以 Scooby 为小核。全量运行时，得分高于三颗大核各自单独运行。</p>
              <a className="lm-card-link" href={EMBED_LINKS.campbell} target="_blank" rel="noopener noreferrer">在 Hugging Face 查看<ArrowUpRight aria-hidden /></a>
            </article>
          </div>
          <div data-reveal><Scatter /></div>
        </div>

        <BigLittle />

        <p className="lm-foot">
          得分为 MTEB(cmn, v1) 31 项任务主指标的平均值，使用 mteb 2.27.22 评测，Campbell 为半精度结果；其他模型数据取自公开成绩库 2026-11-26 快照。
          训练数据包含部分任务的训练集，非零样本成绩。吞吐在 A800 上以短文本测得。两个模型均以 CC BY-NC 4.0 许可发布。
        </p>
      </div>
    </section>
  );
}
