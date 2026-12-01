"use client";

import type { CSSProperties } from "react";
import { Crown, Headphones, Link2, Mic, Play, Plus, UserPlus } from "lucide-react";
import type { LockProduct } from "@/lib/data/lock";
import { usePrefersReducedMotion } from "../../../hooks/usePrefersReducedMotion";
import WorldInfo from "../WorldInfo";
import { useParallax, useSequence } from "../hooks";
import "./games.css";

/**
 * LockGames 的世界：和其他产品一样，左边是产品介绍，右边是界面缩影。
 * 讲的是平台本身，不是平台上的某一款游戏：开一间房、把房间码发出去、朋友陆续入座、语音接通、开局。
 * 缩影两层：后面是大厅（创建房间、凭房间码加入、房间列表），前面浮着这间房的等待室。
 * 界面上的字和真实产品一致（房间码、还需 N 人、可以开始、邀请、空位、等待中、对局中）。
 * 具体的游戏只以「这间房在玩什么」的身份出现（房间卡片上的一个名字），不展开玩法。
 */

const MEMBERS = ["萝卜", "Hofmann", "追追", "乙烯", "姜姜", "饺子"];
const MAX = 12;
/** 能开局的人数（人数条上画刻度的位置） */
const COUNTS = [6, 8, 10, 12];
const CODE = "3649";
/** 每一步房间里有几个人；最后一步房主点了开始 */
const STEPS = [1, 2, 3, 4, 5, 6, 6];
const DURATIONS = [1900, 1100, 1100, 1100, 1100, 2100, 2500];
/** 三处烛火在原图里的位置（百分比）与大小 */
const FLAMES = [[39.3, 15.2, 1], [69.4, 11.2, 1.25], [81, 17, 0.9]];
const DUST = Array.from({ length: 12 }, (_, index) => ({
  left: (index * 37 + 11) % 100,
  top: (index * 53 + 29) % 100,
  size: 1.5 + (index % 4) * 0.7,
  time: 9 + (index % 5) * 2.6,
  delay: -(index * 1.7),
}));

export default function GamesWorld({ product, active }: { product: LockProduct; active: boolean }) {
  const reduced = usePrefersReducedMotion();
  const scene = useParallax<HTMLDivElement>(active);
  const step = useSequence(active, DURATIONS, reduced ? 5 : undefined);
  const size = STEPS[step];
  const started = step === STEPS.length - 1;
  const ready = COUNTS.includes(size);
  const hint = started ? "开局" : ready ? "可以开始" : `还需 ${COUNTS[0] - size} 人`;
  // 大厅里的两间房：自己这间跟着等待室走，另一间已经在对局
  const rooms = [
    { code: CODE, host: MEMBERS[0], size, playing: started, mine: true, framing: "86% 52%" },
    { code: "5127", host: "土豆", size: 8, playing: true, mine: false, framing: "46% 38%" },
  ];

  return (
    <div className="lk-w gm" data-active={active}>
      <WorldInfo product={product} />
      <div ref={scene} className="lk-w-scene gm-scene" style={{ "--px": 0, "--py": 0 } as CSSProperties} aria-hidden>
        <div className="gm-stack">
          {/* 后层：大厅 */}
          <div className="gm-hall">
            <div className="gm-art">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/lock/games-dao.webp" alt="" width={2560} height={1080} loading="lazy" decoding="async" />
              {FLAMES.map(([left, top, scale], index) => (
                <i key={left} className="gm-flame" style={{ left: `${left}%`, top: `${top}%`, "--s": scale, "--d": `${-index * 0.83}s` } as CSSProperties} />
              ))}
              <div className="gm-dust">
                {DUST.map((mote, index) => (
                  <span key={index} style={{ left: `${mote.left}%`, top: `${mote.top}%`, width: mote.size, height: mote.size, animationDuration: `${mote.time}s`, animationDelay: `${mote.delay}s` }} />
                ))}
              </div>
            </div>
            <div className="gm-shade" />
            <p className="gm-bar">
              <span className="gm-brand">
                <span className="gm-tile"><svg viewBox="0 0 28 28"><circle cx="14" cy="11.5" r="3.6" /><path d="M12.2 13.6h3.6l1.3 7h-6.2z" /></svg></span>
                <span>Lock<b>Games</b></span>
              </span>
              <span className="gm-user"><i>{MEMBERS[0].slice(0, 1)}</i>{MEMBERS[0]}</span>
            </p>
            <div className="gm-actions">
              <span className="gm-create"><Plus strokeWidth={2.4} />创建房间</span>
              <span className="gm-join">加入房间<span className="gm-dial"><i /><i /><i /><i /></span></span>
            </div>
            <div className="gm-rooms">
              <p className="gm-rooms-title">房间<small>{rooms.length}</small></p>
              <ul>
                {rooms.map((room) => (
                  <li key={room.code} className="gm-room" data-mine={room.mine} data-playing={room.playing}>
                    <div className="gm-room-art" style={{ backgroundPosition: room.framing }}>
                      <p className="gm-badges"><em>{room.playing ? "对局中" : "等待中"}</em>{room.mine && <b>我的房间</b>}</p>
                      <strong>{room.code}</strong>
                    </div>
                    <p className="gm-room-meta"><span>发刀<small> · {room.host}</small></span><span>{room.size} / {MAX}</span></p>
                    <p className="gm-pips">{Array.from({ length: MAX }, (_, index) => <i key={index} data-on={index < room.size} />)}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 前层：这间房的等待室 */}
          <div className="gm-wait" data-ready={ready} data-started={started}>
            <div className="gm-wait-head">
              <p className="gm-code"><small>房间码</small><b>{CODE}</b></p>
              <p className="gm-voice"><span><Headphones /></span><span data-live="true"><Mic /><i /><i /><i /></span></p>
            </div>
            <p className="gm-status"><b key={hint}>{hint}</b><span>{size} / {MAX}</span></p>
            <p className="gm-meter">
              {Array.from({ length: MAX }, (_, index) => <i key={index} data-on={index < size} data-tick={COUNTS.includes(index + 1)} />)}
            </p>
            <ul className="gm-seats">
              {MEMBERS.map((name, index) => index < size ? (
                <li key={name} className="gm-seat" data-me={index === 0} data-speaking={index === size - 1 && !started}>
                  <span className="gm-avatar">{name.slice(0, 1)}<i /></span>
                  <span className="gm-seat-text">
                    <b>{name}{index === 0 && <em>（你）</em>}</b>
                    {index === 0 ? <small className="gm-host"><Crown />房主</small> : <small>在线</small>}
                  </span>
                  <span className="gm-seat-voice"><i /><i /><i /></span>
                </li>
              ) : (
                <li key={`empty-${index}`} className="gm-seat gm-seat-empty" data-invite={index === size}>
                  <span className="gm-avatar">{index === size && <UserPlus />}</span>
                  <span className="gm-seat-text"><small>{index === size ? "邀请" : "空位"}</small></span>
                </li>
              ))}
            </ul>
            <p className="gm-wait-foot">
              <span className="gm-invite"><Link2 />复制邀请链接</span>
              <span className="gm-start"><Play fill="currentColor" />开始</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
