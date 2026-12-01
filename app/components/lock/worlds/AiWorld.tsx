"use client";

import type { CSSProperties } from "react";
import { ArrowUp, Check, ChevronDown, CornerDownRight, Download, Image as ImageIcon, Loader2, PenLine, Plus, Presentation, Search, SquareTerminal, CalendarDays } from "lucide-react";
import type { LockProduct } from "@/lib/data/lock";
import { usePrefersReducedMotion } from "../../../hooks/usePrefersReducedMotion";
import WorldInfo from "../WorldInfo";
import { useSequence, useTyped } from "../hooks";
import LockOrb from "./LockOrb";
import "./ai.css";

/**
 * LockAI 的世界：一段自己会演的对话。
 * 空状态（3D 锁、问候、建议）→ 输入框里敲字 → 发送时锁扣一下 → 思考、在云沙箱里干活 → 逐词流出回答 → 交付文件。
 * 版式、文案和动效照 LockAI 的对话界面缩小复刻。
 */

const PROMPT = "将周六的排练流程整理成一页幻灯片";
const ANSWER = ["已完成。", "流程分为", "三段：", "热身、", "齐舞合排、", "分组练习，", "各段", "已标注时间", "与负责人。"];
const SUGGESTIONS = [
  { icon: PenLine, label: "写点东西" },
  { icon: ImageIcon, label: "画张图" },
  { icon: Search, label: "查一查" },
  { icon: CalendarDays, label: "排个计划" },
];
const WORK = ["读取 LockPlan 中的周六日程", "生成幻灯片", "校验版式并导出"];
/** 0 空状态，1 敲字，2 已发送等待，3 思考完、沙箱在干活，4 流出回答，5 交付文件，6 停一会儿 */
const STEPS = [2400, 2700, 1500, 3300, 2300, 2600, 2600] as const;

function LockMark({ busy }: { busy: boolean }) {
  return (
    <svg className="ai-mark" data-busy={busy} viewBox="0 0 32 32" fill="none" aria-hidden>
      <g><path d="M11 15V11.5a5 5 0 0 1 10 0V13" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" /></g>
      <rect x="6.5" y="14" width="19" height="14.5" rx="4.6" fill="currentColor" />
      <rect x="13.6" y="18" width="1.7" height="6.4" rx="0.85" fill="var(--w-bg)" />
      <rect x="16.7" y="18" width="1.7" height="6.4" rx="0.85" fill="var(--w-accent)" />
    </svg>
  );
}

export default function AiWorld({ product, active }: { product: LockProduct; active: boolean }) {
  const reduced = usePrefersReducedMotion();
  const step = useSequence(active, STEPS, reduced ? 5 : undefined);
  const typed = useTyped(PROMPT, step === 1, 2200 / PROMPT.length);
  const chat = step >= 2;
  const working = step === 3;

  return (
    <div className="lk-w ai" data-active={active}>
      <WorldInfo product={product} />
      <div className="lk-w-scene ai-scene" data-chat={chat} aria-hidden>
        {/* 那颗锁：空状态时在中间，对话开始后退到左上角 */}
        <LockOrb className="ai-orb" active={active} trigger={chat ? 1 : 0} />

        <div className="ai-empty">
          <p className="ai-hello">晚上好</p>
          <p className="ai-sub">今天想聊点什么？</p>
        </div>

        <div className="ai-thread">
          {chat && (
            <>
              <div className="ai-user">{PROMPT}</div>
              {step === 2 && (
                <p className="ai-wait"><LockMark busy /><span className="ai-shimmer">正在组织回答</span></p>
              )}
              {step >= 3 && (
                <>
                  <p className="ai-think"><span className="ai-think-bars"><i /><i /></span>思考 4 秒<b />1.3k tokens</p>
                  <div className="ai-tool">
                    <p className="ai-tool-title">
                      {working ? <Loader2 className="ai-spin" /> : <SquareTerminal />}
                      {working ? "正在执行第 3 步" : "完成了 3 步操作"}
                    </p>
                    <ol className="ai-work">
                      {WORK.map((item, index) => (
                        <li key={item} style={{ "--i": index } as CSSProperties}><span><Check /></span>{item}</li>
                      ))}
                    </ol>
                  </div>
                </>
              )}
              {step >= 4 && (
                <p className="ai-answer">
                  {ANSWER.map((word, index) => <span key={word} className="ai-word" style={{ "--i": index } as CSSProperties}>{word}</span>)}
                </p>
              )}
              {step >= 5 && (
                <>
                  <div className="ai-doc">
                    <span className="ai-doc-icon"><Presentation /></span>
                    <span className="ai-doc-text"><b>周六排练流程.pptx</b><small>PPTX · 1.2 MB</small></span>
                    <span className="ai-doc-get"><Download /></span>
                  </div>
                  <p className="ai-follow"><CornerDownRight />生成面向新生的版本</p>
                </>
              )}
            </>
          )}
        </div>

        <div className="ai-composer" data-focus={step === 1}>
          <p className="ai-input" data-empty={!typed}>{typed || (chat ? "继续说…" : "想聊点什么？")}{step === 1 && <i />}</p>
          <div className="ai-bar">
            <span className="ai-plus"><Plus /></span>
            <span className="ai-model">Campbell <ChevronDown /></span>
            <span className="ai-level">思考</span>
            <span className="ai-send" data-ready={step === 1 && typed.length > 3} key={step === 1 ? "typing" : "idle"}><ArrowUp strokeWidth={2.4} /></span>
          </div>
        </div>

        <div className="ai-chips">
          {SUGGESTIONS.map(({ icon: Icon, label }) => <span key={label}><Icon />{label}</span>)}
        </div>
      </div>
    </div>
  );
}
