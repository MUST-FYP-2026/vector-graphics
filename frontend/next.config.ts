import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 2026-10-14 关闭 StrictMode 双调用（dev 环境每次 effect 会跑 2 次，导致请求翻倍）
  reactStrictMode: false,

  // 2026-10-16 包体积优化
  experimental: {
    // 让 lucide-react 每个图标独立打包，避免整包加载（dev HMR + prod chunk 更细）
    optimizePackageImports: ['lucide-react'],
  },

  // 生产构建移除 console.log / info / debug（保留 error / warn）
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production'
      ? { exclude: ['error', 'warn'] }
      : false,
  },
};

export default nextConfig;