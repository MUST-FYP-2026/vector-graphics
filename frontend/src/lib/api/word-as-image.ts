import { request } from './client';

/**
 * Word-As-Image（语义排版）API 调用层。
 *
 * 后端接口契约（下周由 Java 端实现，前端按此对齐）：
 * - POST /api/conversions/word-as-image          提交语义排版任务
 * - GET  /api/conversions/word-as-image/health   探测云机 GPU 服务是否在线
 *
 * 云机服务（word-as-image-service，未部署）参数为 snake_case，
 * 由 Java 端负责 camelCase -> snake_case 转换，前端只需关心 camelCase。
 */

/** Word-As-Image 生成参数 */
export interface WordAsImageParams {
  /** 要渲染的单词（如 "BUNNY"） */
  word: string;
  /** 语义概念（默认与 word 相同，如 "BUNNY"） */
  semanticConcept: string;
  /** 要在单词中变形的字母（如 "Y"），必须是 word 中的一个字符 */
  optimizedLetter: string;
  /** 字体名，对应 code/data/fonts/<font>.ttf */
  font: string;
  /** 随机种子，不同 seed 产生不同变形 */
  seed: number;
  /** 优化迭代次数（论文默认 500，越大细节越丰富、越慢） */
  numIter: number;
  /** Stable Diffusion 提示词后缀 */
  promptSuffix: string;
}

/** Word-As-Image 生成结果 */
export interface WordAsImageResponse {
  conversionId?: number;
  fileId?: number;
  /** success=同步完成；processing=异步处理中（配合 SSE）；failed=失败 */
  status: 'success' | 'processing' | 'failed';
  /** 变形后的完整单词 SVG */
  svgUrl: string | null;
  /** 渲染预览 PNG */
  previewUrl: string | null;
  width: number | null;
  height: number | null;
  message: string;
}

/** 提交语义排版任务 */
export function generateWordAsImage(
  params: WordAsImageParams,
  taskId?: string,
  signal?: AbortSignal
) {
  return request<WordAsImageResponse>('/api/conversions/word-as-image', {
    method: 'POST',
    body: JSON.stringify({ ...params, taskId }),
    signal,
  });
}

/**
 * 探测云机 Word-As-Image 服务是否在线。
 * 云机未开机或隧道未建立时返回 { available: false }。
 */
export function checkWordAsImageHealth(signal?: AbortSignal) {
  return request<{ available: boolean }>('/api/conversions/word-as-image/health', {
    method: 'GET',
    signal,
  });
}
