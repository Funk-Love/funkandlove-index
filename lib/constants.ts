import type { IconName } from "./icons";
import { TEAM_DESCRIPTION, TEAM_PHILOSOPHY, FEATURES } from "./data/team";

/**
 * 全站统一的 navbar 高度（px）
 * 滚动锚点偏移、sticky 计算等均基于此值
 */
export const NAV_HEIGHT = 80;

/**
 * 社交媒体链接配置
 */
export interface SocialLink {
  platform: string;
  /** 图标名,由 lib/icons.ts 解析 */
  icon: IconName;
  url?: string;
  isComingSoon: boolean;
}

/**
 * 团队特色配置
 */
export interface Feature {
  icon: string; // Lucide icon name
  title: string;
  description: string;
}

/**
 * 导航链接配置
 * href 和 path 二选一。
 */
export interface NavLink {
  id: string;
  label: string;
  /** 首页内的锚点（如 "#team"）。在其他页面上，导航会把它变成回到首页对应位置的链接 */
  href?: string;
  /** 站内独立页面的路径（如 "/lock/"） */
  path?: string;
}

/**
 * 站点配置 - 包含所有团队信息和内容
 */
export const SITE_CONFIG = {
  // 基本信息
  name: "Funk & Love",
  slogan: "Lock it, Point it, Groove it!",
  description: "浙江大学DFM街舞社Locking团队",
  organization: "浙江大学DFM街舞社",
  danceStyle: "Locking（锁舞）",
  memberCount: "50+",
  
  // 团队描述（数据源于 lib/data/team.ts）
  teamDescription: TEAM_DESCRIPTION,

  // 团队理念（数据源于 lib/data/team.ts）
  philosophy: TEAM_PHILOSOPHY,

  // 团队特色（数据源于 lib/data/team.ts）
  features: FEATURES,
  
  // 社交媒体链接
  socialLinks: [
    {
      platform: "抖音",
      icon: "Video",
      url: "https://www.douyin.com/user/MS4wLjABAAAAowd4J-nvC1oFpGl7FmBJ78xwqblR_a_wSAIiiYG5V1HEKfTwStguqsSPbARI7WuV",
      isComingSoon: false
    },
    {
      platform: "微信视频号",
      icon: "MessageCircle",
      url: undefined,
      isComingSoon: true
    },
    {
      platform: "B站",
      icon: "Tv",
      url: undefined,
      isComingSoon: true
    },
    {
      platform: "Instagram",
      icon: "Instagram",
      url: undefined,
      isComingSoon: true
    }
  ] as SocialLink[],
  
  // 图片路径配置
  images: {
    /**
     * 团队合照（桌面 Team 整屏、移动端相框共用）
     * 换届换照片时用新文件名（带年份），避开浏览器与 OSS 处理结果的缓存；
     * 下面两项跟着一起换，scripts/gen-lqip.mjs 的 SOURCES 同步。
     */
    teamPhoto: "/images/team-2026.jpg",

    /** teamPhoto 的原图像素尺寸，桌面整屏裁切按这个比例摆放 */
    teamPhotoSize: { width: 7008, height: 4672 },

    /**
     * 桌面整屏裁切时的纵向重心（0 顶 ~ 1 底，等同 object-position 的 y）。
     * 这张照片人物集中在下方三分之二、顶部是树，取 0.8 让宽屏也能保住前排。
     */
    teamPhotoFocusY: 0.8,

    /** 合照的模糊占位图，由 `npm run lqip` 从 teamPhoto 生成 */
    teamPhotoLqip: "/images/team-2026-lqip.webp",

    /**
     * 合照成员轮廓与花名
     * 坐标系与 teamPhoto 原图像素一致；文件缺失时合照照常显示，只是没有悬停花名。
     */
    teamOutlines: "/images/team-2026.json",

    /**
     * 团队特色背景图片
     * 建议尺寸: 1920x1080px (16:9)
     * 用途: 团队特色区域右侧背景
     */
    featuresBackground: "/images/features-bg.png",
    
    /**
     * Favicon 图标
     * 尺寸: 32x32px 或 64x64px
     * 格式: .ico
     */
    favicon: "/favicon.ico",
    
    /**
     * Logo 图标
     * 建议尺寸: 512x512px
     * 格式: .png (透明背景)
     * 用途: OpenGraph、PWA图标等
     */
    logo: "/icon.png"
  }
};

/**
 * 导航链接配置
 * 桌面 Navigation 与移动 MobileNav 共用，顺序即显示顺序。
 * 活动、周边两个子站在重构完成前不对外，这里不放入口。
 */
export const NAV_LINKS: NavLink[] = [
  { id: "home", label: "首页", href: "#hero" },
  { id: "team", label: "队伍", href: "#team" },
  { id: "history", label: "历史", href: "#leaders" },
  { id: "lock", label: "工坊", path: "/lock/" },
];
