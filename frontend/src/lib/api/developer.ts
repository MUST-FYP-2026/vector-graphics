import { request, getApiBase } from './client';

export interface ApiKeyItem {
  id: number;
  userId: number;
  name: string;
  accessKey: string;
  rateLimitPerMin: number;
  dailyQuota: number;
  remainingDailyQuota: number;
  status: 'active' | 'revoked' | 'disabled';
  totalCalls: number;
  lastUsedAt?: string | null;
  lastUsedIp?: string | null;
  createdAt: string;
}

export interface ApiUsageLogItem {
  id: number;
  apiKeyId: number;
  keyName: string;
  endpoint: string;
  method: string;
  statusCode: number;
  processTimeMs: number;
  clientIp?: string;
  createdAt: string;
}

export interface DeveloperStats {
  activeKeyCount: number;
  totalCalls: number;
  todayCalls: number;
  todayRemainingQuota: number;
  successRate: number;
  avgProcessTimeMs: number;
  recentLogs: ApiUsageLogItem[];
}

export interface OpenApiVectorizeResult {
  svg: string;
  width: number;
  height: number;
  pathCount: number;
  nodeCount: number;
  processTimeMs: number;
}

export interface OpenApiPingResult {
  status: string;
  keyName: string;
  userId: number;
  rateLimitPerMin: number;
  dailyQuota: number;
  remainingDailyQuota: number;
  serverTime: string;
  message: string;
}

/**
 * 获取我的全部 API Key
 */
export async function getMyApiKeys(): Promise<ApiKeyItem[]> {
  return request<ApiKeyItem[]>('/api/developer/keys');
}

/**
 * 创建新 API Key
 */
export async function createApiKey(data: {
  name: string;
  rateLimitPerMin?: number;
  dailyQuota?: number;
}): Promise<ApiKeyItem> {
  return request<ApiKeyItem>('/api/developer/keys', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/**
 * 吊销 API Key
 */
export async function revokeApiKey(id: number): Promise<void> {
  return request<void>(`/api/developer/keys/${id}/revoke`, {
    method: 'POST',
  });
}

/**
 * 重新生成 API Key Secret
 */
export async function regenerateApiKey(id: number): Promise<ApiKeyItem> {
  return request<ApiKeyItem>(`/api/developer/keys/${id}/regenerate`, {
    method: 'POST',
  });
}

/**
 * 删除 API Key
 */
export async function deleteApiKey(id: number): Promise<void> {
  return request<void>(`/api/developer/keys/${id}`, {
    method: 'DELETE',
  });
}

/**
 * 获取开发者仪表盘统计
 */
export async function getDeveloperStats(): Promise<DeveloperStats> {
  return request<DeveloperStats>('/api/developer/stats');
}

/**
 * 沙盒环境测试 Open API Ping 探活
 */
export async function testOpenApiPing(apiKey: string): Promise<{
  status: number;
  headers: Record<string, string>;
  data: any;
}> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/v1/ping`, {
    method: 'GET',
    headers: {
      'X-API-Key': apiKey,
    },
  });

  const headers: Record<string, string> = {};
  res.headers.forEach((val, key) => {
    headers[key] = val;
  });

  const json = await res.json().catch(() => ({}));
  return {
    status: res.status,
    headers,
    data: json,
  };
}

/**
 * 沙盒环境测试 Open API 矢量化
 */
export async function testOpenApiVectorize(
  apiKey: string,
  file: File,
  params: Record<string, any> = {}
): Promise<{
  status: number;
  headers: Record<string, string>;
  data: any;
}> {
  const base = getApiBase();
  const formData = new FormData();
  formData.append('file', file);
  Object.keys(params).forEach((key) => {
    formData.append(key, String(params[key]));
  });

  const res = await fetch(`${base}/api/v1/vectorize`, {
    method: 'POST',
    headers: {
      'X-API-Key': apiKey,
    },
    body: formData,
  });

  const headers: Record<string, string> = {};
  res.headers.forEach((val, key) => {
    headers[key] = val;
  });

  const json = await res.json().catch(() => ({}));
  return {
    status: res.status,
    headers,
    data: json,
  };
}
