import { mapErrorMessage } from '@/lib/constants';

const BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080';

/**
 * 统一的 API 错误类。
 *
 * code 约定：
 * - 4xx/5xx：与后端返回的 code 一致
 * - 499：前端主动取消（AbortError）
 * - 504：请求超时（TimeoutError）
 * - 500：网络异常（连接失败、DNS 失败等）
 */
export class ApiError extends Error {
  code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
    this.name = 'ApiError';
  }
}

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

function clearAuthAndRedirect() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  const path = window.location.pathname;
  if (path !== '/login' && path !== '/register') {
    const redirect = encodeURIComponent(path + window.location.search);
    window.location.href = `/login?redirect=${redirect}`;
  }
}

/**
 * 发起 HTTP 请求，自动附加 JWT、统一处理响应格式。
 *
 * @param path    相对路径，如 `/api/files/my`
 * @param options fetch 配置
 * @returns       业务数据（`data` 字段）
 * @throws ApiError 失败时抛出，message 已映射为友好文案
 */
export async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    ...((options.headers as Record<string, string>) || {}),
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // 默认 5 分钟超时（大图/超高清转换可能很慢）
  const TIMEOUT_MS = 5 * 60 * 1000;

  const externalSignal = options.signal;
  let timeoutController: AbortController | null = null;
  let finalSignal: AbortSignal | undefined = externalSignal || undefined;

  if (externalSignal) {
    // 用户传了 signal，尊重用户控制，不加内部超时
    finalSignal = externalSignal;
  } else {
    timeoutController = new AbortController();
    finalSignal = timeoutController.signal;
    setTimeout(() => {
      timeoutController?.abort(new DOMException('请求超时', 'TimeoutError'));
    }, TIMEOUT_MS);
  }

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers,
      signal: finalSignal,
    });
  } catch (err) {
    // 用户主动取消：AbortError（fetch 规范）
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(499, mapErrorMessage('请求已取消'));
    }
    // 超时：我们主动 abort 时传入的 reason.name === 'TimeoutError'
    if (err instanceof Error && err.name === 'TimeoutError') {
      throw new ApiError(504, mapErrorMessage('请求超时'));
    }
    // 其他网络层失败（连接拒绝、DNS、CORS 等）
    throw new ApiError(500, mapErrorMessage('网络请求失败'));
  }

  // 响应体解析
  let json: { code?: number; message?: string; data?: unknown };
  try {
    json = await res.json();
  } catch {
    throw new ApiError(500, mapErrorMessage('服务返回错误'));
  }

  if (json.code === 401) {
    clearAuthAndRedirect();
    throw new ApiError(401, json.message || mapErrorMessage('登录已过期'));
  }

  if (json.code !== 0) {
    // 业务错误：后端 message 可能是分类前缀（如"服务繁忙：xxx"），
    // 交给 mapErrorMessage 做关键词匹配。
    throw new ApiError(json.code ?? 500, mapErrorMessage(json.message));
  }
  return json.data as T;
}

/**
 * 拼接后端静态资源完整 URL。
 *
 * @param p 相对路径（如 `/static/uploads/xxx.png`）或完整 URL
 * @returns 可直接用于 `<img src>` 的 URL
 */
export function assetUrl(p: string | null | undefined): string {
  if (!p) return '';
  if (p.startsWith('http')) return p;
  return `${BASE_URL}${p}`;
}

export const API_BASE_URL = BASE_URL;