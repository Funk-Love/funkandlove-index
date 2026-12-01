import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'export',
  // 子页面导出成「目录/index.html」（如 lock/index.html），OSS 静态托管按子目录首页解析 /lock/
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
