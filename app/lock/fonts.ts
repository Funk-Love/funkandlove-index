import localFont from "next/font/local";

/**
 * Fraunces 可变字体（latin 子集，含 opsz / wght / SOFT / WONK 四个轴），Lock 家族的字标字体。
 * 全站只有这一份声明，由根布局挂到 html 上（过场的门、导航里的产品菜单、工坊页都要用）。
 * 不预加载：Next 的字体预加载清单是全站共用的，开了的话首页也会在首屏抢着取这两个文件。
 * 首页空闲后由 PageTransition 在后台取；直接打开工坊页时，门等字体到了才开。
 * OFL 1.1 许可，文件来自 @fontsource-variable/fraunces。
 */
export const fraunces = localFont({
  src: [
    { path: "../fonts/Fraunces-latin-normal.woff2", style: "normal", weight: "100 900" },
    { path: "../fonts/Fraunces-latin-italic.woff2", style: "italic", weight: "100 900" },
  ],
  display: "swap",
  variable: "--font-fraunces",
  preload: false,
});
