import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 2026-10-14 关闭 StrictMode 双调用（dev 环境每次 effect 会跑 2 次，导致请求翻倍）
  reactStrictMode: false,
};

export default nextConfig;
