/**
 * 工坊页（/lock/）的内容：Lock 产品家族与两个开放模型。
 * 文案只写事实，书面、简短：用名词和短陈述句，不用口语（「跑」「找东西」「凑一桌」这类说法不出现）。
 * 数字出处见各产品仓库的 README 与模型说明页。
 */

export type LockProductId = "plan" | "cloud" | "ai" | "games" | "auth";

export interface LockProduct {
  id: LockProductId;
  /** 产品名 = "Lock" + suffix，字标在两者之间断开 */
  suffix: string;
  /** 两到五个字的定位 */
  role: string;
  /** 一句话 */
  line: string;
  /** 能力关键词，每条不超过八个字 */
  points: string[];
  url: string;
  domain: string;
  /** 不写就是已上线 */
  status?: string;
  /** 即将推出的形态（只展示，不给链接） */
  soon?: string;
  /** 使用前要知道的限制，一句话 */
  note?: string;
  /** 暗底上的强调色，取自各产品自己的设计令牌 */
  accent: string;
}

export const LOCK_PRODUCTS: LockProduct[] = [
  {
    id: "plan",
    suffix: "Plan",
    role: "日程与出勤",
    line: "排练与活动，一处统筹。",
    points: ["日程", "出勤回复", "时段投票", "日历订阅"],
    url: "https://plan.funk-and.love",
    domain: "plan.funk-and.love",
    accent: "oklch(0.76 0.1 345)",
  },
  {
    id: "cloud",
    suffix: "Cloud",
    role: "影像档案",
    line: "每一次训练与演出，完整归档。",
    points: ["活动归档", "人物与画面检索", "节拍尺", "慢放、镜像、对比"],
    url: "https://cloud.funk-and.love",
    domain: "cloud.funk-and.love",
    soon: "LockCloud App",
    accent: "oklch(0.7 0.135 262)",
  },
  {
    id: "ai",
    suffix: "AI",
    role: "智能助手",
    line: "不止对话，更能执行。",
    points: ["对话与搜索", "图像、视频、音乐", "云端沙箱"],
    url: "https://ai.funk-and.love",
    domain: "ai.funk-and.love",
    soon: "LockAI Desktop",
    accent: "oklch(0.745 0.138 56)",
  },
  {
    id: "games",
    suffix: "Games",
    role: "线上桌游",
    line: "身处各地，同桌对局。",
    points: ["房间码邀请", "3D 牌桌", "空间语音"],
    url: "https://games.funk-and.love",
    domain: "games.funk-and.love",
    status: "Beta",
    note: "暂仅支持桌面浏览器",
    accent: "oklch(0.76 0.16 58)",
  },
  {
    id: "auth",
    suffix: "Auth",
    role: "统一账号",
    line: "一个账号，通行全部产品。",
    points: ["单点登录", "个人资料", "OAuth 2.1 与 OIDC"],
    url: "https://auth.funk-and.love",
    domain: "auth.funk-and.love",
    accent: "oklch(0.77 0.074 176)",
  },
];

/**
 * 向量模型对比图的数据：MTEB(cmn, v1) 31 项任务主指标的平均分。
 * 其他模型的分数取自公开成绩库 2026-11-26 的快照（与两个模型说明页里的对比表一致）。
 * params 单位是百万。
 */
export interface EmbedPoint {
  name: string;
  params: number;
  score: number;
  ours?: "scooby" | "campbell";
}

export const EMBED_POINTS: EmbedPoint[] = [
  { name: "Scooby Embed v1", params: 27, score: 64.28, ours: "scooby" },
  { name: "tiny-embed-27m", params: 28, score: 59.62 },
  { name: "gte-small-zh", params: 30, score: 60.05 },
  { name: "piccolo-base-zh", params: 51, score: 63.43 },
  { name: "Dmeta-embedding-zh-small", params: 74, score: 66.02 },
  { name: "Conan-embedding-v1", params: 326, score: 72.5 },
  { name: "Yuan-embedding-2.0-zh", params: 326, score: 72.64 },
  { name: "ritrieve_zh_v1", params: 326, score: 72.72 },
  { name: "Jasper-Token-Compression-600M", params: 607, score: 73.55 },
  { name: "Campbell Embed v1", params: 1030, score: 73.32, ours: "campbell" },
  { name: "Qwen3-Embedding-4B", params: 4000, score: 72.28 },
  { name: "Qwen3-Embedding-8B", params: 7600, score: 73.86 },
  { name: "gme-Qwen2-VL-7B-Instruct", params: 8300, score: 70.72 },
  { name: "bge-multilingual-gemma2", params: 9200, score: 67.64 },
  { name: "F2LLM-v2-14B", params: 14000, score: 68.26 },
];

/** Campbell 的三种用法（数字出自模型说明页的 Lite and full 一节，A800、短文本） */
export const CAMPBELL_MODES = [
  { id: "lite", label: "轻量", cores: 1, dims: "512", speed: 13030, ndcg: 64.59 },
  { id: "two", label: "两阶段", cores: 4, dims: "512 + 5888", speed: null, ndcg: 77.33 },
  { id: "full", label: "全量", cores: 4, dims: "5888", speed: 686, ndcg: 79.69 },
] as const;

export const EMBED_LINKS = {
  scooby: "https://huggingface.co/funkandlove/scooby-embed-v1",
  campbell: "https://huggingface.co/funkandlove/campbell-embed-v1",
};

/** 宣传与技术部现任成员（花名） */
export const LOCK_CREW = ["Hofmann", "萝卜"];
