import { request } from './client';
import type { ConvertResponse } from '@/types/api';

/**
 * 可选的矢量化引擎。
 * - vtracer ：本机 CPU 服务（8000），秒级完成
 * - supersvg：云机 GPU 服务（8002，AutoDL RTX 4090D），分钟级，效果更贴近论文
 */
export type ConvertEngine = 'vtracer' | 'supersvg';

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
  return request<{ status: string; resultUrl: string | null; errorMessage: string | null }>(`/api/conversions/${id}`, {
    method: 'GET',
  });
}