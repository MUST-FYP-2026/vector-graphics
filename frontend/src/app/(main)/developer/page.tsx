'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { useAuthStore } from '@/stores/auth-store';
import { getApiBase } from '@/lib/api/client';
import {
  ApiKeyItem,
  DeveloperStats,
  getMyApiKeys,
  createApiKey,
  revokeApiKey,
  regenerateApiKey,
  deleteApiKey,
  getDeveloperStats,
  testOpenApiPing,
  testOpenApiVectorize,
} from '@/lib/api/developer';
import {
  Key,
  Terminal,
  Activity,
  FileCode,
  Copy,
  Check,
  Eye,
  EyeOff,
  RefreshCw,
  Trash2,
  Plus,
  Play,
  Send,
  Zap,
  ShieldCheck,
  AlertCircle,
  Clock,
  Sparkles,
  ArrowRight,
  Code2,
  Server,
  Layers,
  Upload,
} from 'lucide-react';
import { toast } from '@/lib/toast-store';

type ActiveTab = 'keys' | 'stats' | 'sandbox' | 'docs';

function DeveloperCenterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, hydrated } = useAuthStore();

  const [activeTab, setActiveTab] = useState<ActiveTab>('keys');
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [stats, setStats] = useState<DeveloperStats | null>(null);
  const [loading, setLoading] = useState(true);

  // 密钥遮罩状态 (keyId -> boolean)
  const [revealedKeys, setRevealedKeys] = useState<Record<number, boolean>>({});
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // 创建 Key 弹窗
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyRateLimit, setNewKeyRateLimit] = useState(60);
  const [newKeyDailyQuota, setNewKeyDailyQuota] = useState(1000);
  const [creating, setCreating] = useState(false);

  // 沙盒状态
  const [selectedSandboxKey, setSelectedSandboxKey] = useState<string>('');
  const [sandboxEndpoint, setSandboxEndpoint] = useState<'/api/v1/ping' | '/api/v1/vectorize'>('/api/v1/ping');
  const [sandboxFile, setSandboxFile] = useState<File | null>(null);
  const [sandboxColorMode, setSandboxColorMode] = useState<'color' | 'binary'>('color');
  const [sandboxSpeckle, setSandboxSpeckle] = useState<number>(4);
  const [sandboxRunning, setSandboxRunning] = useState(false);
  const [sandboxResponse, setSandboxResponse] = useState<{
    status: number;
    headers: Record<string, string>;
    data: any;
    elapsedMs?: number;
  } | null>(null);

  // 代码示例语言切换
  const [docLang, setDocLang] = useState<'curl' | 'python' | 'node'>('curl');

  // URL tab 同步
  useEffect(() => {
    const tab = searchParams.get('tab') as ActiveTab;
    if (tab && ['keys', 'stats', 'sandbox', 'docs'].includes(tab)) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  const loadData = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const [fetchedKeys, fetchedStats] = await Promise.all([
        getMyApiKeys(),
        getDeveloperStats(),
      ]);
      setKeys(fetchedKeys);
      setStats(fetchedStats);
      if (fetchedKeys.length > 0 && !selectedSandboxKey) {
        setSelectedSandboxKey(fetchedKeys[0].accessKey);
      }
    } catch (err: any) {
      toast.error(err.message || '加载开发者数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hydrated && user) {
      loadData();
    }
  }, [hydrated, user]);

  const handleTabChange = (tab: ActiveTab) => {
    setActiveTab(tab);
    router.replace(`/developer?tab=${tab}`);
  };

  const handleCopyKey = (key: ApiKeyItem) => {
    navigator.clipboard.writeText(key.accessKey);
    setCopiedId(key.id);
    toast.success('API Key 已复制到剪贴板');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleReveal = (id: number) => {
    setRevealedKeys((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) {
      toast.error('请输入 Key 名称');
      return;
    }
    try {
      setCreating(true);
      const created = await createApiKey({
        name: newKeyName.trim(),
        rateLimitPerMin: newKeyRateLimit,
        dailyQuota: newKeyDailyQuota,
      });
      setKeys((prev) => [created, ...prev]);
      if (!selectedSandboxKey) {
        setSelectedSandboxKey(created.accessKey);
      }
      toast.success(`API 密钥「${created.name}」创建成功`);
      setShowCreateModal(false);
      setNewKeyName('');
    } catch (err: any) {
      toast.error(err.message || '创建失败');
    } finally {
      setCreating(false);
    }
  };

  const handleRevokeKey = async (key: ApiKeyItem) => {
    if (!confirm(`确定要吊销密钥「${key.name}」吗？吊销后将无法调用任何开放接口！`)) return;
    try {
      await revokeApiKey(key.id);
      setKeys((prev) =>
        prev.map((k) => (k.id === key.id ? { ...k, status: 'revoked' } : k))
      );
      toast.success(`密钥「${key.name}」已成功吊销`);
    } catch (err: any) {
      toast.error(err.message || '吊销失败');
    }
  };

  const handleRegenerateKey = async (key: ApiKeyItem) => {
    if (!confirm(`确定要重新生成密钥「${key.name}」的凭据吗？原有凭据将立即失效！`)) return;
    try {
      const updated = await regenerateApiKey(key.id);
      setKeys((prev) => prev.map((k) => (k.id === key.id ? updated : k)));
      toast.success(`密钥「${key.name}」已重新生成凭据`);
    } catch (err: any) {
      toast.error(err.message || '重新生成失败');
    }
  };

  const handleDeleteKey = async (key: ApiKeyItem) => {
    if (!confirm(`确定要彻底删除密钥「${key.name}」吗？此操作不可恢复！`)) return;
    try {
      await deleteApiKey(key.id);
      setKeys((prev) => prev.filter((k) => k.id !== key.id));
      toast.success(`密钥「${key.name}」已删除`);
    } catch (err: any) {
      toast.error(err.message || '删除失败');
    }
  };

  // 运行沙盒测试
  const handleRunSandbox = async () => {
    if (!selectedSandboxKey) {
      toast.error('请先选择或输入一个 API Key');
      return;
    }
    setSandboxRunning(true);
    setSandboxResponse(null);
    const start = performance.now();

    try {
      if (sandboxEndpoint === '/api/v1/ping') {
        const res = await testOpenApiPing(selectedSandboxKey);
        const elapsed = Math.round(performance.now() - start);
        setSandboxResponse({ ...res, elapsedMs: elapsed });
      } else {
        if (!sandboxFile) {
          toast.error('矢量化接口需要上传一张测试图片');
          setSandboxRunning(false);
          return;
        }
        const res = await testOpenApiVectorize(selectedSandboxKey, sandboxFile, {
          colormode: sandboxColorMode,
          filterSpeckle: sandboxSpeckle,
        });
        const elapsed = Math.round(performance.now() - start);
        setSandboxResponse({ ...res, elapsedMs: elapsed });
      }
    } catch (err: any) {
      toast.error(err.message || '沙盒请求出错');
    } finally {
      setSandboxRunning(false);
    }
  };

  const apiBase = typeof window !== 'undefined' ? getApiBase() : 'http://localhost:8080';

  if (!hydrated) return null;

  return (
    <>
      <Header />
      <main className="min-h-screen pb-20 pt-8 px-4 sm:px-6 max-w-7xl mx-auto">
        {/* 顶部 Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-neutral-900 via-neutral-950 to-neutral-900 border border-white/10 p-8 sm:p-10 mb-8 shadow-2xl">
          <div className="absolute top-0 right-0 w-96 h-96 bg-[#f9cf00]/10 blur-[100px] pointer-events-none rounded-full" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f9cf00]/10 border border-[#f9cf00]/30 text-xs font-semibold text-[#f9cf00] mb-3">
                <Terminal className="w-3.5 h-3.5" />
                <span>Vector Graphics Open Platform v1</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                开发者 <span className="text-[#f9cf00]">开放平台</span>
              </h1>
              <p className="mt-2 text-sm sm:text-base text-neutral-400 max-w-2xl">
                为你的应用、自动化工作流与微服务接入超高清矢量化 (VTracer) 与栅格转矢量核心能力。支持高并发 API Key 鉴权、在线沙盒调试与用量审计。
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {user ? (
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#f9cf00] to-[#ff9500] text-black font-semibold text-sm hover:opacity-90 transition-all shadow-lg shadow-[#f9cf00]/20"
                >
                  <Plus className="w-4 h-4" />
                  创建 API 密钥
                </button>
              ) : (
                <Link
                  href="/login?redirect=/developer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#f9cf00] text-black font-semibold text-sm hover:opacity-90 transition-all"
                >
                  登录获取 API Key
                </Link>
              )}
            </div>
          </div>

          {/* 导航 Tabs */}
          <div className="flex items-center gap-2 mt-8 border-t border-white/5 pt-6 overflow-x-auto no-scrollbar">
            <button
              onClick={() => handleTabChange('keys')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeTab === 'keys'
                  ? 'bg-white/10 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Key className="w-4 h-4 text-[#f9cf00]" />
              API 密钥管理
              <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-white/10 text-neutral-300">
                {keys.length}
              </span>
            </button>

            <button
              onClick={() => handleTabChange('stats')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeTab === 'stats'
                  ? 'bg-white/10 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Activity className="w-4 h-4 text-emerald-400" />
              用量监控与日志
            </button>

            <button
              onClick={() => handleTabChange('sandbox')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeTab === 'sandbox'
                  ? 'bg-white/10 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Play className="w-4 h-4 text-purple-400" />
              在线沙盒调试
            </button>

            <button
              onClick={() => handleTabChange('docs')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeTab === 'docs'
                  ? 'bg-white/10 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <FileCode className="w-4 h-4 text-blue-400" />
              接入文档 & SDK
            </button>
          </div>
        </div>

        {/* 提示未登录 */}
        {!user && (
          <div className="p-6 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-200 text-sm flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-yellow-400 shrink-0" />
              <span>你当前处于未登录状态。你可以查看接入文档与 API 规范，登录后即可创建免费 API 密钥并在沙盒中在线调试。</span>
            </div>
            <Link
              href="/login?redirect=/developer"
              className="px-4 py-1.5 rounded-lg bg-yellow-500 text-black font-semibold text-xs shrink-0 hover:bg-yellow-400 transition-colors"
            >
              立即登录
            </Link>
          </div>
        )}

        {/* ==================== TAB 1: 密钥管理 ==================== */}
        {activeTab === 'keys' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Key className="w-5 h-5 text-[#f9cf00]" />
                  我的 API 密钥
                </h2>
                <p className="text-xs text-neutral-400 mt-1">
                  每个凭据均享有每分钟并发频次限制与独立每日调用配额，请妥善保管私密密钥。
                </p>
              </div>
              {user && (
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center gap-1.5 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  新建 Key
                </button>
              )}
            </div>

            {loading ? (
              <div className="p-12 text-center text-neutral-400 text-sm">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#f9cf00]" />
                加载密钥列表中...
              </div>
            ) : keys.length === 0 ? (
              <div className="p-12 rounded-2xl bg-neutral-900/60 border border-white/5 text-center">
                <Key className="w-12 h-12 text-neutral-600 mx-auto mb-3" />
                <p className="text-neutral-300 font-medium text-base">暂无任何 API 密钥</p>
                <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                  点击右上角「创建 API 密钥」，获取你的第一个开发者访问凭据。
                </p>
                {user && (
                  <button
                    onClick={() => setShowCreateModal(true)}
                    className="mt-4 px-4 py-2 rounded-xl bg-[#f9cf00] text-black font-semibold text-xs inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    立即创建
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-4">
                {keys.map((key) => {
                  const isRevealed = revealedKeys[key.id];
                  const isCopied = copiedId === key.id;
                  const isRevoked = key.status === 'revoked';

                  return (
                    <div
                      key={key.id}
                      className={`p-6 rounded-2xl border transition-all ${
                        isRevoked
                          ? 'bg-neutral-950/40 border-red-500/20 opacity-70'
                          : 'bg-neutral-900/80 border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        {/* 左侧信息 */}
                        <div className="space-y-2">
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-white text-base">{key.name}</span>
                            <span
                              className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium ${
                                key.status === 'active'
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                  : key.status === 'revoked'
                                  ? 'bg-red-500/10 text-red-400 border border-red-500/30'
                                  : 'bg-neutral-500/10 text-neutral-400 border border-neutral-500/30'
                              }`}
                            >
                              {key.status === 'active' ? '正常启用' : key.status === 'revoked' ? '已吊销' : '已禁用'}
                            </span>
                            <span className="text-xs text-neutral-400 flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              创建于 {key.createdAt?.substring(0, 10)}
                            </span>
                          </div>

                          {/* 密钥字符串显示区 */}
                          <div className="flex items-center gap-2">
                            <div className="font-mono text-xs bg-black/60 px-3 py-2 rounded-xl border border-white/10 text-neutral-300 flex items-center gap-3 max-w-md w-full justify-between">
                              <span className="truncate select-all">
                                {isRevealed
                                  ? key.accessKey
                                  : `${key.accessKey.substring(0, 10)}••••••••••••••••••••••••`}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => toggleReveal(key.id)}
                                  className="text-neutral-400 hover:text-white transition-colors"
                                  title={isRevealed ? '隐藏密钥' : '显示完整密钥'}
                                >
                                  {isRevealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopyKey(key)}
                                  className="text-neutral-400 hover:text-[#f9cf00] transition-colors"
                                  title="复制密钥"
                                >
                                  {isCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 右侧配额与操作 */}
                        <div className="flex flex-wrap items-center gap-6">
                          {/* 频次与配额统计 */}
                          <div className="flex items-center gap-4 text-xs">
                            <div className="bg-white/[0.03] px-3.5 py-2 rounded-xl border border-white/5">
                              <div className="text-neutral-400">并发限额</div>
                              <div className="font-semibold text-white mt-0.5">{key.rateLimitPerMin} 次/分钟</div>
                            </div>
                            <div className="bg-white/[0.03] px-3.5 py-2 rounded-xl border border-white/5">
                              <div className="text-neutral-400">今日配额</div>
                              <div className="font-semibold text-white mt-0.5">
                                <span className="text-[#f9cf00]">{key.remainingDailyQuota}</span> / {key.dailyQuota}
                              </div>
                            </div>
                            <div className="bg-white/[0.03] px-3.5 py-2 rounded-xl border border-white/5">
                              <div className="text-neutral-400">累计调用</div>
                              <div className="font-semibold text-white mt-0.5">{key.totalCalls} 次</div>
                            </div>
                          </div>

                          {/* 操作按钮 */}
                          <div className="flex items-center gap-2">
                            {key.status === 'active' && (
                              <>
                                <button
                                  onClick={() => handleRegenerateKey(key)}
                                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white transition-all text-xs"
                                  title="重新生成凭据"
                                >
                                  <RefreshCw className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleRevokeKey(key)}
                                  className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all text-xs"
                                  title="吊销密钥"
                                >
                                  <ShieldCheck className="w-4 h-4" />
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => handleDeleteKey(key)}
                              className="p-2 rounded-xl bg-white/5 hover:bg-red-500/15 text-neutral-400 hover:text-red-400 transition-all text-xs"
                              title="删除密钥"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: 用量监控与日志 ==================== */}
        {activeTab === 'stats' && (
          <div className="space-y-8">
            {/* 指标卡片 */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-6 rounded-2xl bg-neutral-900/80 border border-white/10">
                <div className="flex items-center justify-between text-neutral-400 text-xs">
                  <span>有效 API 密钥</span>
                  <Key className="w-4 h-4 text-[#f9cf00]" />
                </div>
                <div className="text-3xl font-extrabold text-white mt-2">
                  {stats?.activeKeyCount ?? 0}
                </div>
                <div className="text-xs text-neutral-500 mt-1">可随时创建新密钥</div>
              </div>

              <div className="p-6 rounded-2xl bg-neutral-900/80 border border-white/10">
                <div className="flex items-center justify-between text-neutral-400 text-xs">
                  <span>今日调用量</span>
                  <Activity className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-3xl font-extrabold text-white mt-2">
                  {stats?.todayCalls ?? 0}
                </div>
                <div className="text-xs text-neutral-500 mt-1">
                  累计调用 {stats?.totalCalls ?? 0} 次
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-neutral-900/80 border border-white/10">
                <div className="flex items-center justify-between text-neutral-400 text-xs">
                  <span>今日剩余配额</span>
                  <Zap className="w-4 h-4 text-purple-400" />
                </div>
                <div className="text-3xl font-extrabold text-purple-400 mt-2">
                  {stats?.todayRemainingQuota ?? 0}
                </div>
                <div className="text-xs text-neutral-500 mt-1">每日 00:00 自动刷新</div>
              </div>

              <div className="p-6 rounded-2xl bg-neutral-900/80 border border-white/10">
                <div className="flex items-center justify-between text-neutral-400 text-xs">
                  <span>调用成功率 & 耗时</span>
                  <Server className="w-4 h-4 text-blue-400" />
                </div>
                <div className="text-3xl font-extrabold text-white mt-2">
                  {stats?.successRate ?? 100}%
                </div>
                <div className="text-xs text-neutral-500 mt-1">
                  平均响应 {stats?.avgProcessTimeMs ?? 0}ms
                </div>
              </div>
            </div>

            {/* 最近调用明细表 */}
            <div className="rounded-2xl bg-neutral-900/80 border border-white/10 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  最近调用审计明细 (最近 20 条)
                </h3>
                <button
                  onClick={loadData}
                  className="text-xs text-neutral-400 hover:text-white flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  刷新
                </button>
              </div>

              {stats?.recentLogs && stats.recentLogs.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-neutral-400">
                        <th className="py-2.5 px-3">状态码</th>
                        <th className="py-2.5 px-3">请求端点</th>
                        <th className="py-2.5 px-3">使用密钥</th>
                        <th className="py-2.5 px-3">耗时</th>
                        <th className="py-2.5 px-3">客户端 IP</th>
                        <th className="py-2.5 px-3">调用时间</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-mono">
                      {stats.recentLogs.map((log) => {
                        const is2xx = log.statusCode >= 200 && log.statusCode < 300;
                        const is429 = log.statusCode === 429;

                        return (
                          <tr key={log.id} className="hover:bg-white/[0.02]">
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded font-bold ${
                                  is2xx
                                    ? 'bg-emerald-500/10 text-emerald-400'
                                    : is429
                                    ? 'bg-yellow-500/10 text-yellow-400'
                                    : 'bg-red-500/10 text-red-400'
                                }`}
                              >
                                {log.statusCode}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-neutral-200">
                              <span className="text-neutral-500 mr-1.5">{log.method}</span>
                              {log.endpoint}
                            </td>
                            <td className="py-2.5 px-3 text-neutral-300">{log.keyName}</td>
                            <td className="py-2.5 px-3 text-neutral-400">{log.processTimeMs}ms</td>
                            <td className="py-2.5 px-3 text-neutral-400">{log.clientIp || '127.0.0.1'}</td>
                            <td className="py-2.5 px-3 text-neutral-400">{log.createdAt?.replace('T', ' ')}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-8 text-center text-neutral-500 text-xs">
                  暂无调用记录，可在「在线沙盒调试」中发起测试体验！
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: 在线沙盒调试 ==================== */}
        {activeTab === 'sandbox' && (
          <div className="grid lg:grid-cols-2 gap-8">
            {/* 左侧：请求控制台 */}
            <div className="p-6 rounded-2xl bg-neutral-900/80 border border-white/10 space-y-5">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Play className="w-4 h-4 text-purple-400" />
                  API 在线调试控制台
                </h3>
                <p className="text-xs text-neutral-400 mt-1">
                  无需编写任何代码，直接在沙盒中实时触发 OpenAPI 端点并观察返回结果与限流头。
                </p>
              </div>

              {/* 密钥选择 */}
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  请求凭证 (X-API-Key)
                </label>
                {keys.length > 0 ? (
                  <select
                    value={selectedSandboxKey}
                    onChange={(e) => setSelectedSandboxKey(e.target.value)}
                    className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#f9cf00]"
                  >
                    {keys.map((k) => (
                      <option key={k.id} value={k.accessKey}>
                        {k.name} ({k.accessKey.substring(0, 14)}...) - {k.status}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="输入或粘贴你的 API Key (vg_live_...)"
                    value={selectedSandboxKey}
                    onChange={(e) => setSelectedSandboxKey(e.target.value)}
                    className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#f9cf00] font-mono"
                  />
                )}
              </div>

              {/* 接口选择 */}
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  测试接口 Endpoint
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSandboxEndpoint('/api/v1/ping')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      sandboxEndpoint === '/api/v1/ping'
                        ? 'bg-purple-500/10 border-purple-500/40 text-white'
                        : 'bg-white/[0.02] border-white/10 text-neutral-400 hover:text-white'
                    }`}
                  >
                    <div className="font-mono text-xs font-bold text-emerald-400">GET</div>
                    <div className="font-semibold text-xs mt-0.5">/api/v1/ping</div>
                    <div className="text-[11px] text-neutral-500 mt-0.5">凭证探活与配额查询</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSandboxEndpoint('/api/v1/vectorize')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      sandboxEndpoint === '/api/v1/vectorize'
                        ? 'bg-purple-500/10 border-purple-500/40 text-white'
                        : 'bg-white/[0.02] border-white/10 text-neutral-400 hover:text-white'
                    }`}
                  >
                    <div className="font-mono text-xs font-bold text-[#f9cf00]">POST</div>
                    <div className="font-semibold text-xs mt-0.5">/api/v1/vectorize</div>
                    <div className="text-[11px] text-neutral-500 mt-0.5">图片智能转矢量 SVG</div>
                  </button>
                </div>
              </div>

              {/* 如果选的是矢量化接口，展示参数表单 */}
              {sandboxEndpoint === '/api/v1/vectorize' && (
                <div className="space-y-4 pt-2 border-t border-white/5">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                      上传测试图片 (PNG / JPG / WebP)
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setSandboxFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-neutral-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#f9cf00] file:text-black hover:file:opacity-90"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-neutral-400 mb-1">
                        色彩模式
                      </label>
                      <select
                        value={sandboxColorMode}
                        onChange={(e) => setSandboxColorMode(e.target.value as any)}
                        className="w-full bg-black/60 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="color">彩色 (Color)</option>
                        <option value="binary">黑白线稿 (Binary)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-400 mb-1">
                        杂点过滤 (filterSpeckle)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="64"
                        value={sandboxSpeckle}
                        onChange={(e) => setSandboxSpeckle(Number(e.target.value))}
                        className="w-full bg-black/60 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={sandboxRunning}
                onClick={handleRunSandbox}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-semibold text-sm hover:opacity-95 transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-500/20 disabled:opacity-50"
              >
                {sandboxRunning ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    正在请求开放接口...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    发起沙盒调用 (Send Request)
                  </>
                )}
              </button>
            </div>

            {/* 右侧：响应展示 */}
            <div className="p-6 rounded-2xl bg-neutral-900/80 border border-white/10 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-emerald-400" />
                  响应结果 (Response Inspector)
                </h3>
                {sandboxResponse && (
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`px-2 py-0.5 rounded font-bold ${
                        sandboxResponse.status === 200
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : 'bg-red-500/10 text-red-400 border border-red-500/30'
                      }`}
                    >
                      {sandboxResponse.status}
                    </span>
                    <span className="text-neutral-400">{sandboxResponse.elapsedMs}ms</span>
                  </div>
                )}
              </div>

              {!sandboxResponse ? (
                <div className="flex-1 flex flex-col items-center justify-center py-16 text-neutral-500 text-xs">
                  <Play className="w-10 h-10 mb-2 opacity-30 text-purple-400" />
                  请在左侧配置参数并点击「发起沙盒调用」
                </div>
              ) : (
                <div className="space-y-4 flex-1 flex flex-col">
                  {/* 响应头信息 */}
                  <div className="p-3 rounded-xl bg-black/60 border border-white/5 font-mono text-[11px] space-y-1 text-neutral-400">
                    <div className="text-neutral-500 font-bold mb-1">Rate Limit Headers:</div>
                    <div>X-RateLimit-Limit: {sandboxResponse.headers['x-ratelimit-limit'] || '60'}</div>
                    <div>X-RateLimit-Remaining: {sandboxResponse.headers['x-ratelimit-remaining'] || '59'}</div>
                    <div>X-Quota-Daily-Limit: {sandboxResponse.headers['x-quota-daily-limit'] || '1000'}</div>
                    <div>X-Quota-Daily-Remaining: {sandboxResponse.headers['x-quota-daily-remaining'] || '998'}</div>
                  </div>

                  {/* 如果返回了 SVG，显示实时预览 */}
                  {sandboxResponse.data?.data?.svg && (
                    <div className="p-4 rounded-xl bg-black/40 border border-white/5">
                      <div className="text-xs font-semibold text-neutral-400 mb-2 flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-[#f9cf00]" />
                        矢量化渲染预览 ({sandboxResponse.data.data.width}×{sandboxResponse.data.data.height}px, {sandboxResponse.data.data.pathCount} 路径)
                      </div>
                      <div
                        className="w-full h-48 bg-neutral-950 rounded-lg flex items-center justify-center overflow-hidden p-2 border border-white/5"
                        dangerouslySetInnerHTML={{ __html: sandboxResponse.data.data.svg }}
                      />
                    </div>
                  )}

                  {/* JSON 响应体 */}
                  <div className="flex-1">
                    <pre className="p-3 rounded-xl bg-black/80 border border-white/5 font-mono text-[11px] text-emerald-400 overflow-auto max-h-72">
                      {JSON.stringify(sandboxResponse.data, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: 接入文档 & SDK ==================== */}
        {activeTab === 'docs' && (
          <div className="space-y-8">
            <div className="p-6 rounded-2xl bg-neutral-900/80 border border-white/10">
              <h2 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                <Code2 className="w-5 h-5 text-blue-400" />
                快速接入指南 (Quickstart Guide)
              </h2>
              <p className="text-xs text-neutral-400 leading-relaxed max-w-3xl">
                所有 Open API 接口均挂载在 <code className="text-[#f9cf00] bg-white/5 px-1.5 py-0.5 rounded">/api/v1/*</code> 命名空间下。只需在请求头中携带 <code className="text-emerald-400 bg-white/5 px-1.5 py-0.5 rounded">X-API-Key: vg_live_...</code> 即可完成身份认证与限流配额鉴权。
              </p>

              {/* 代码语言切换 */}
              <div className="flex items-center gap-2 mt-6 mb-3">
                <button
                  onClick={() => setDocLang('curl')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    docLang === 'curl' ? 'bg-[#f9cf00] text-black' : 'bg-white/5 text-neutral-400 hover:text-white'
                  }`}
                >
                  cURL
                </button>
                <button
                  onClick={() => setDocLang('python')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    docLang === 'python' ? 'bg-blue-500 text-white' : 'bg-white/5 text-neutral-400 hover:text-white'
                  }`}
                >
                  Python (requests)
                </button>
                <button
                  onClick={() => setDocLang('node')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    docLang === 'node' ? 'bg-emerald-500 text-white' : 'bg-white/5 text-neutral-400 hover:text-white'
                  }`}
                >
                  Node.js (fetch)
                </button>
              </div>

              {/* 代码块 */}
              <div className="relative rounded-xl overflow-hidden bg-black/90 border border-white/10">
                <pre className="p-4 text-xs font-mono text-neutral-300 overflow-x-auto">
                  {docLang === 'curl' && `curl -X POST "${apiBase}/api/v1/vectorize" \\
  -H "X-API-Key: vg_live_your_api_key_here" \\
  -F "file=@/path/to/icon.png" \\
  -F "colormode=color" \\
  -F "filterSpeckle=4"`}

                  {docLang === 'python' && `import requests

url = "${apiBase}/api/v1/vectorize"
headers = {
    "X-API-Key": "vg_live_your_api_key_here"
}

with open("icon.png", "rb") as f:
    files = {"file": f}
    data = {"colormode": "color", "filterSpeckle": 4}
    response = requests.post(url, headers=headers, files=files, data=data)
    
result = response.json()
print("SVG Output:", result["data"]["svg"])`}

                  {docLang === 'node' && `import fs from 'fs';
import FormData from 'form-data';
import fetch from 'node-fetch';

const form = new FormData();
form.append('file', fs.createReadStream('./icon.png'));
form.append('colormode', 'color');

const res = await fetch('${apiBase}/api/v1/vectorize', {
  method: 'POST',
  headers: {
    'X-API-Key': 'vg_live_your_api_key_here',
    ...form.getHeaders()
  },
  body: form
});

const json = await res.json();
console.log('SVG:', json.data.svg);`}
                </pre>
              </div>
            </div>

            {/* 开放端点规范表 */}
            <div className="p-6 rounded-2xl bg-neutral-900/80 border border-white/10">
              <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
                <Server className="w-4 h-4 text-emerald-400" />
                OpenAPI v1 端点规范
              </h3>

              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-bold">GET</span>
                    <span className="font-bold text-white">/api/v1/ping</span>
                    <span className="text-neutral-500">凭证可用性与配额探活</span>
                  </div>
                  <p className="text-xs text-neutral-400">
                    验证 API Key 是否合法、查询当前账号的并发限制与今日剩余配额。
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="px-2 py-0.5 rounded bg-[#f9cf00]/10 text-[#f9cf00] font-bold">POST</span>
                    <span className="font-bold text-white">/api/v1/vectorize</span>
                    <span className="text-neutral-500">图片转高清矢量 SVG</span>
                  </div>
                  <p className="text-xs text-neutral-400">
                    接收 multipart/form-data 图片文件（PNG/JPG/WebP），经由底层 VTracer 引擎矢量化并返回标准 SVG 源码及节点统计。
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 font-bold">POST</span>
                    <span className="font-bold text-white">/api/v1/svg-to-png</span>
                    <span className="text-neutral-500">矢量 SVG 导出多倍高分辨率 PNG</span>
                  </div>
                  <p className="text-xs text-neutral-400">
                    接收 JSON 格式的 SVG 文本与 scale 缩放倍率（1x/2x/4x），返回高质量 Base64 PNG 图像。
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 模态弹窗：创建 API Key ==================== */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="w-full max-w-md bg-neutral-900 border border-white/15 rounded-3xl p-6 sm:p-8 shadow-2xl relative">
              <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-2">
                <Key className="w-5 h-5 text-[#f9cf00]" />
                新建 API 访问密钥
              </h3>
              <p className="text-xs text-neutral-400 mb-6">
                每个密钥将生成唯一的 <code className="text-[#f9cf00]">vg_live_...</code> 凭证用于服务端认证。
              </p>

              <form onSubmit={handleCreateKey} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    密钥用途描述 *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="例如：生产后端微服务、自动化脚本、内测调用"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    className="w-full bg-black/60 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#f9cf00]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-400 mb-1">
                      每分钟并发限制
                    </label>
                    <input
                      type="number"
                      min="10"
                      max="300"
                      value={newKeyRateLimit}
                      onChange={(e) => setNewKeyRateLimit(Number(e.target.value))}
                      className="w-full bg-black/60 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white"
                    />
                    <span className="text-[10px] text-neutral-500">默认 60 次/分</span>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-400 mb-1">
                      每日调用配额
                    </label>
                    <input
                      type="number"
                      min="100"
                      max="10000"
                      value={newKeyDailyQuota}
                      onChange={(e) => setNewKeyDailyQuota(Number(e.target.value))}
                      className="w-full bg-black/60 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white"
                    />
                    <span className="text-[10px] text-neutral-500">默认 1000 次/天</span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/5">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 rounded-xl text-neutral-400 hover:text-white text-xs"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-5 py-2 rounded-xl bg-[#f9cf00] text-black font-semibold text-xs hover:opacity-90 disabled:opacity-50"
                  >
                    {creating ? '创建中...' : '确认生成密钥'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

export default function DeveloperPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <DeveloperCenterContent />
    </Suspense>
  );
}
