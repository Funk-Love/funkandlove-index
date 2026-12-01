import type { Metadata } from "next";
import { NAV_LINKS } from "@/lib/constants";
import LockView from "../components/lock/LockView";

const label = NAV_LINKS.find((link) => link.id === "lock")?.label ?? "工坊";
const description = "Funk & Love 宣传与技术部自研产品系列：LockPlan、LockCloud、LockAI、LockGames，统一使用 LockAuth 账号登录。";

export const metadata: Metadata = {
  title: `${label} - Funk & Love`,
  description,
  openGraph: {
    title: `Lock ${label} - Funk & Love`,
    description,
    images: ["/icon.png"],
    type: "website",
  },
};

/** 工坊页：Lock 产品家族。页面本体是客户端组件，这里只放元信息 */
export default function LockPage() {
  return <LockView />;
}
