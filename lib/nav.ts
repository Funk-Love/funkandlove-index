/**
 * 导航的两个小工具，桌面 Navigation 与移动 MobileNav 共用。
 * 站点开了 trailingSlash，路径比较前统一去掉末尾斜杠。
 */
const trim = (path: string) => path.replace(/\/+$/, "") || "/";

/** 当前地址是不是这个页面 */
export function isCurrentPath(pathname: string | null, path: string) {
  return trim(pathname ?? "/") === trim(path);
}

/** 首页锚点在其他页面上的写法："#team" 变成 "/#team"，回页首直接是 "/" */
export function homeHref(anchor: string) {
  return anchor === "#hero" ? "/" : `/${anchor}`;
}
