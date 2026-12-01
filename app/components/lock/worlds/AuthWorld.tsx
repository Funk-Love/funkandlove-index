"use client";

import type { CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { LOCK_PRODUCTS, type LockProduct } from "@/lib/data/lock";
import { usePrefersReducedMotion } from "../../../hooks/usePrefersReducedMotion";
import WorldInfo from "../WorldInfo";
import { useParallax, useSequence, useTyped } from "../hooks";
import "./auth.css";

/**
 * LockAuth 的世界：登录页。
 * 和 LockAuth 的入口页一个思路：表单每填对一项，就有弹子顶到剪切线；全部到位，锁芯转开，然后把人送去要去的服务。
 * 每演一轮换一个目的地（Plan、Cloud、AI、Games），同一个账号。
 */

const SERVICES = LOCK_PRODUCTS.filter((product) => product.id !== "auth");
const EMAIL = "locker@funk-and.love";
/** 0 空表单，1 敲邮箱，2 敲密码，3 提交，4 成功 */
const PHASES = [1000, 1700, 1400, 1000, 2900];
const DURATIONS = SERVICES.flatMap(() => PHASES);
const SEATED = [0, 0, 2, 4, 5];
/** 五颗下弹子的长度（占轨道的比例）和没到位时的落差 */
const PINS = [[30, 15], [38, 11], [26, 19], [34, 13], [31, 17]];

export default function AuthWorld({ product, active }: { product: LockProduct; active: boolean }) {
  const reduced = usePrefersReducedMotion();
  const scene = useParallax<HTMLDivElement>(active);
  const step = useSequence(active, DURATIONS, reduced ? 4 : undefined);
  const phase = step % PHASES.length;
  const service = SERVICES[Math.floor(step / PHASES.length) % SERVICES.length];
  const email = useTyped(EMAIL, phase === 1, 1500 / EMAIL.length);
  const password = useTyped("••••••••••", phase === 2, 110);
  const seated = SEATED[phase];
  const done = phase === 4;

  return (
    <div className="lk-w au" data-flip="true" data-active={active}>
      <WorldInfo product={product} />
      <div ref={scene} className="lk-w-scene au-scene" style={{ "--px": 0, "--py": 0 } as CSSProperties} aria-hidden>
        {/* 锁芯：剪切线 + 五颗弹子 */}
        <div className="au-lock" data-open={done} data-typing={phase === 1 || phase === 2}>
          <i className="au-shear" />
          {PINS.map(([length, drop], index) => (
            <span key={index} className="au-pin" data-seated={index < seated}
              style={{ "--len": `${length}%`, "--drop": `${drop}%`, "--i": index } as CSSProperties}>
              <i className="au-driver" /><i className="au-key" />
            </span>
          ))}
        </div>

        {/* 雾面玻璃板 */}
        <div className="au-slab">
          <p className="au-brand">
            <svg className="au-mark" data-turn={done} viewBox="0 0 32 32" fill="none">
              <circle cx="16" cy="16" r="13" stroke="currentColor" strokeWidth="1.3" opacity="0.45" />
              <circle cx="16" cy="16" r="9.4" fill="currentColor" />
              <g><rect x="13.95" y="11.5" width="1.7" height="9" rx="0.85" fill="var(--w-bg)" /><rect x="16.95" y="11.5" width="1.7" height="9" rx="0.85" fill="var(--w-accent)" /></g>
            </svg>
            <span className="lk-wordmark"><i>Lock</i><b>Auth</b></span>
          </p>

          {done ? (
            <div className="au-welcome" key={service.id}>
              <p className="au-title">欢迎回来，萝卜。</p>
              <p className="au-sub">正在前往 <b style={{ color: service.accent }}>Lock{service.suffix}</b>…</p>
              <i className="au-line" style={{ "--to": service.accent } as CSSProperties} />
            </div>
          ) : (
            <div className="au-form" key={`form-${service.id}`}>
              <p className="au-title">登录</p>
              <p className="au-sub">登录以继续使用 Lock{service.suffix}。</p>
              <label>邮箱</label>
              <p className="au-field" data-focus={phase === 1}>{phase >= 2 ? EMAIL : email}{phase === 1 && <i />}</p>
              <label>密码<span>忘记密码？</span></label>
              <p className="au-field au-field-password" data-focus={phase === 2}>{phase >= 3 ? "••••••••••" : password}{phase === 2 && <i />}</p>
              <p className="au-submit" data-press={phase === 3}>登录<ArrowRight strokeWidth={2.2} /></p>
            </div>
          )}

          <ul className="au-services">
            {SERVICES.map((item) => (
              <li key={item.id} data-on={item.id === service.id} style={{ "--accent": item.accent } as CSSProperties}>
                <span className="lk-bars" />{item.suffix}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
