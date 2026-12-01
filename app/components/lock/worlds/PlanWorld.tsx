"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, MapPin } from "lucide-react";
import type { LockProduct } from "@/lib/data/lock";
import { usePrefersReducedMotion } from "../../../hooks/usePrefersReducedMotion";
import WorldInfo from "../WorldInfo";
import { useParallax, useSequence } from "../hooks";
import "./plan.css";

/**
 * LockPlan 的世界：日程首页。
 * 后层是周视图，前层是「下一次活动」（翻页牌倒计时）和出勤回复，按 LockPlan 自己的令牌和结构缩小复刻。
 * 倒计时真的在走；回复按钮可以点，不点的话会自己演示一遍。
 */

const DAYS = ["一", "二", "三", "四", "五", "六", "日"];
const HOURS = [14, 15, 16, 17, 18, 19, 20, 21];
const TODAY = 2;
/** [星期, 开始, 结束, 标题, 样式] */
const EVENTS: [number, number, number, string, "called" | "other" | "sel"][] = [
  [1, 19, 21, "例训", "called"],
  [3, 19.5, 21.5, "齐舞排练", "sel"],
  [5, 15, 18, "外场演出", "other"],
  [4, 18, 19.5, "基本功", "other"],
];
const REPLIES = [
  { id: "ontime", label: "准时", tone: "ok", pill: "已确认" },
  { id: "late", label: "迟到", tone: "warn", pill: "迟到" },
  { id: "early", label: "早退", tone: "warn", pill: "早退" },
  { id: "leave", label: "请假", tone: "danger", pill: "请假" },
] as const;
const START_SECONDS = 1 * 3600 + 5 * 60 + 9;

/** 翻页牌的一位。只有值变了才翻：上半片先翻下去，下半片再落下来 */
function Flap({ value, delay, still }: { value: string; delay: number; still: boolean }) {
  const top = useRef<HTMLElement>(null);
  const bottom = useRef<HTMLElement>(null);
  const leafTop = useRef<HTMLSpanElement>(null);
  const leafBottom = useRef<HTMLSpanElement>(null);
  const shown = useRef<string | null>(null);

  useEffect(() => {
    const [t, b, lt, lb] = [top.current, bottom.current, leafTop.current, leafBottom.current];
    if (!t || !b || !lt || !lb) return;
    const old = shown.current;
    shown.current = value;
    t.textContent = value;
    if (old === null || old === value || still) { b.textContent = value; return; }
    b.textContent = old;
    lt.firstElementChild!.textContent = old;
    lb.firstElementChild!.textContent = value;
    lt.style.visibility = "visible";
    const down = lt.animate([{ transform: "rotateX(0deg)" }, { transform: "rotateX(-90deg)" }],
      { duration: 150, delay, easing: "cubic-bezier(.55,0,.9,.4)", fill: "both" });
    let landing: Animation | undefined;
    down.onfinish = () => {
      lt.style.visibility = "hidden";
      lb.style.visibility = "visible";
      landing = lb.animate([{ transform: "rotateX(90deg)" }, { transform: "rotateX(0deg)" }],
        { duration: 190, easing: "cubic-bezier(.2,.9,.3,1.2)", fill: "both" });
      landing.onfinish = () => { b.textContent = value; lb.style.visibility = "hidden"; };
    };
    return () => { down.cancel(); landing?.cancel(); b.textContent = value; lt.style.visibility = "hidden"; lb.style.visibility = "hidden"; };
  }, [value, delay, still]);

  return (
    <span className="pl-flap">
      <span className="pl-flap-half pl-flap-top"><b ref={top} /></span>
      <span className="pl-flap-half pl-flap-bottom"><b ref={bottom} /></span>
      <span ref={leafTop} className="pl-flap-half pl-flap-top pl-flap-leaf"><b /></span>
      <span ref={leafBottom} className="pl-flap-half pl-flap-bottom pl-flap-leaf"><b /></span>
    </span>
  );
}

function Countdown({ active, still }: { active: boolean; still: boolean }) {
  const [left, setLeft] = useState(START_SECONDS);
  useEffect(() => {
    if (!active || still) return;
    const timer = setInterval(() => setLeft((value) => (value > 1 ? value - 1 : START_SECONDS)), 1000);
    return () => clearInterval(timer);
  }, [active, still]);
  const parts: [string, string][] = [
    [String(Math.floor(left / 3600)), "时"],
    [String(Math.floor(left / 60) % 60).padStart(2, "0"), "分"],
    [String(left % 60).padStart(2, "0"), "秒"],
  ];
  const digits = parts.reduce((sum, [text]) => sum + text.length, 0);
  let position = 0;
  return (
    <span className="pl-count" aria-label={`${parts.map(([text, unit]) => text + unit).join("")}后开始`}>
      {parts.map(([text, unit]) => (
        <span key={unit} className="pl-count-group" aria-hidden>
          {[...text].map((char, index) => {
            // 从最右一位开始翻，每往左一位多等 60ms
            const delay = (digits - 1 - position++) * 60;
            return <Flap key={index} value={char} delay={delay} still={still} />;
          })}
          <i>{unit}</i>
        </span>
      ))}
    </span>
  );
}

export default function PlanWorld({ product, active }: { product: LockProduct; active: boolean }) {
  const reduced = usePrefersReducedMotion();
  const scene = useParallax<HTMLDivElement>(active);
  // 没人点的时候自己演示：待回复 → 点「准时」→ 扣上
  const demo = useSequence(active, [2600, 4200], reduced ? 1 : undefined);
  const [choice, setChoice] = useState<string | null>(null);
  const selected = choice ?? (demo === 1 ? "ontime" : null);
  const reply = REPLIES.find((item) => item.id === selected);
  const confirmed = 5 + (selected === "ontime" ? 1 : 0);

  return (
    <div className="lk-w pl" data-active={active}>
      <WorldInfo product={product} />
      <div ref={scene} className="lk-w-scene pl-scene" style={{ "--px": 0, "--py": 0 } as CSSProperties}>
        {/* 后层：周视图 */}
        <div className="pl-grid" aria-hidden>
          <div className="pl-grid-head">
            <span />
            {DAYS.map((day, index) => (
              <span key={day} data-today={index === TODAY}><small>{day}</small><b>{14 + index}</b></span>
            ))}
          </div>
          <div className="pl-grid-body">
            <div className="pl-grid-hours">{HOURS.map((hour) => <span key={hour}>{hour}:00</span>)}</div>
            {DAYS.map((day, index) => (
              <div key={day} className="pl-grid-day" data-today={index === TODAY} data-off={index === 6}>
                {EVENTS.filter(([weekday]) => weekday === index).map(([, from, to, title, kind]) => (
                  <div key={title} className={`pl-event pl-event-${kind}`}
                    style={{ top: `${(from - HOURS[0]) / HOURS.length * 100}%`, height: `${(to - from) / HOURS.length * 100}%` }}>
                    <b>{title}</b>
                    {/* 结束时间单独包一层：一天那一列窄到放不下时只留开始时间（plan.css 的容器查询） */}
                    <span>{`${Math.floor(from)}:${from % 1 ? "30" : "00"}`}<i>{`–${Math.floor(to)}:${to % 1 ? "30" : "00"}`}</i></span>
                  </div>
                ))}
                {index === TODAY && <i className="pl-now" />}
              </div>
            ))}
          </div>
        </div>

        {/* 前层：下一次活动 */}
        <div className={`pl-card pl-next${reply ? " is-locked" : ""}`}>
          <span className="pl-glow" aria-hidden />
          <div className="pl-next-main">
            <div>
              <p className="pl-next-when">明天 19:30</p>
              <p className="pl-next-title">齐舞排练</p>
              <p className="pl-next-where"><MapPin aria-hidden />排练厅</p>
            </div>
            <div className="pl-next-count">
              <Countdown active={active} still={reduced} />
              <small>后开始</small>
            </div>
          </div>
          <div className="pl-next-foot">
            <span className="pl-pill" data-tone={reply?.tone ?? "accent"} key={reply?.id ?? "pending"}>
              {reply?.id === "ontime" ? <Check aria-hidden /> : <i aria-hidden />}
              {reply?.pill ?? "待回复"}
            </span>
            <span className="pl-next-total">{confirmed}/8 已确认</span>
          </div>
        </div>

        {/* 前层：出勤回复 */}
        <div className="pl-card pl-reply">
          <p className="pl-reply-title">出勤回复</p>
          <div className="pl-reply-buttons" role="group" aria-label="出勤回复（演示）">
            {REPLIES.map((item) => (
              <button key={item.id} type="button" data-tone={item.tone} aria-pressed={selected === item.id}
                onClick={() => setChoice(choice === item.id ? null : item.id)}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
