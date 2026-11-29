import { getApiBase, request } from './client';
import type { ConvertResponse } from '@/types/api';

/**
 * 可选的矢量化引擎。
 * - vtracer ：本机 CPU 服务（8000），秒级完成
 * - supersvg：云机 GPU 服务（8002，AutoDL RTX 4090D），分钟级，效果更贴近论文
 */
export type ConvertEngine = 'vtracer' | 'supersvg';

export interface ConversionStatusItem {
  id: number;
  fileId: number;
  sourceFormat: string;
  targetFormat: string;
  status: string;
  paramsJson: string | null;
  resultUrl: string | null;
  errorMessage: string | null;
  width: number | null;
  height: number | null;
  processTimeMs?: number;
  fileSize?: number;
  pathCount?: number;
  nodeCount?: number;
  colorCount?: number;
}

export interface BatchConvertItemResponse {
  index: number;
  originalName: string;
  fileId: number | null;
  conversionId: number | null;
  taskId: string;
  status: string;
  originalUrl: string | null;
  errorMessage: string | null;
}

export interface BatchConvertResponse {
  batchId: string;
  total: number;
  accepted: number;
  failed: number;
  items: BatchConvertItemResponse[];
}

export interface SvgOptimizeRequest {
  svgContent: string;
  precision?: number;
  removeCommentsAndMetadata?: boolean;
  shortenColors?: boolean;
  removeDefaultAttrs?: boolean;
  removeEmptyContainers?: boolean;
  minifyWhitespace?: boolean;
}

export interface SvgOptimizeResponse {
  optimizedSvg: string;
  originalBytes: number;
  optimizedBytes: number;
  savedBytes: number;
  reductionPercent: number;
  originalPathCount: number;
  originalNodeCount: number;
  originalColorCount: number;
  optimizedPathCount: number;
  optimizedNodeCount: number;
  optimizedColorCount: number;
  appliedRules: string[];
}

export function convertImage(
  file: File,
  params: Record<string, unknown> = {},
  taskId?: string,
  signal?: AbortSignal
) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('params', JSON.stringify(params));
  if (taskId) formData.append('taskId', taskId);

  return request<ConvertResponse>('/api/conversions/convert', {
    method: 'POST',
    body: formData,
    signal,
  });
}

/** 调用云机 GPU 上的 SuperSVG 引擎做矢量化 */
export function convertImageSuperSvg(
  file: File,
  params: Record<string, unknown> = {},
  taskId?: string,
  signal?: AbortSignal
) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('params', JSON.stringify(params));
  if (taskId) formData.append('taskId', taskId);

  return request<ConvertResponse>('/api/conversions/convert-supersvg', {
    method: 'POST',
    body: formData,
    signal,
  });
}

/**
 * 探测云机 SuperSVG 服务是否在线。
 * 云机关机或端口转发隧道未建立时返回 { available: false }。
 */
export function checkSupersvgHealth(signal?: AbortSignal) {
  return request<{ available: boolean }>('/api/conversions/supersvg/health', {
    method: 'GET',
    signal,
  });
}

/**
 * 查询转换记录状态（轮询专用）。
 */
export function getConversionById(id: number) {
  return request<ConversionStatusItem>(`/api/conversions/${id}`, {
    method: 'GET',
  });
}

/**
 * 批量提交图片转 SVG 任务（单次最多 20 张）。
 */
export function batchConvertImages(
  files: File[],
  params: Record<string, unknown> = {},
  taskIds: string[] = [],
  signal?: AbortSignal
) {
  const formData = new FormData();
  files.forEach((f) => formData.append('files', f));
  formData.append('params', JSON.stringify(params));
  taskIds.forEach((tid) => formData.append('taskIds', tid));

  return request<BatchConvertResponse>('/api/conversions/batch-convert', {
    method: 'POST',
    body: formData,
    signal,
  });
}

/**
 * 批量查询转换状态与矢量指标。
 */
export function getBatchConversionStatus(conversionIds: number[]) {
  return request<ConversionStatusItem[]>('/api/conversions/batch-status', {
    method: 'POST',
    body: JSON.stringify({ conversionIds }),
  });
}

/**
 * 打包下载批量转换得到的 SVG ZIP 压缩包。
 */
export async function downloadBatchZip(fileIds: number[], zipName = 'vector-graphics-batch.zip') {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const res = await fetch(`${getApiBase()}/api/conversions/batch-zip`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ fileIds, zipName }),
  });

  if (!res.ok) {
    let msg = `打包下载失败 (${res.status})`;
    try {
      const json = await res.json();
      if (json?.message) msg = json.message;
    } catch {
      // ignore non-json error
    }
    throw new Error(msg);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = zipName.endsWith('.zip') ? zipName : `${zipName}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 服务端 SVG 安全清洗与结构压缩优化。
 */
export function optimizeSvgServer(payload: SvgOptimizeRequest) {
  return request<SvgOptimizeResponse>('/api/conversions/optimize-svg', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
