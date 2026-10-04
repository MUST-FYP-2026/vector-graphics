/**
 * 全局常量。
 */

/** 进度条动画最小展示时长（毫秒）—— 保证粒子消散 + 重组完整播完 */
export const MIN_PROGRESS_MS = 3200;
/** 等粒子重组动画完整播完（regather 3.2s + 缓冲） */
export const REGATHER_WAIT_MS = 3500;

/** 进度条到 100% 后的缓冲时长（毫秒）—— 避免结果瞬间闪现 */
export const PROGRESS_FINISH_BUFFER_MS = 3500;

/**
 * 错误文案映射表。
 *
 * 键为"关键词"，值为面向用户的友好文案。
 * 查找时使用【包含匹配】：只要原始消息里含有关键词就命中，
 * 这样后端的 `服务返回错误(status=500)` 也能正确匹配到 `服务返回错误`。
 *
 * 关键词按"信息量从大到小"排序，避免短关键词抢先命中长关键词的场景。
 */
export const ERROR_MESSAGES: Record<string, string> = {
  // === 后端分类前缀（来自 VectorizerClient / EsrganClient）===
  // 后端抛错时用这四个前缀之一，前端映射成友好文案
  '网络异常': '网络异常，请检查网络连接后重试',
  '服务繁忙': '服务繁忙，请稍后重试',
  '服务返回错误': '服务暂时不可用，请稍后重试',
  '服务内部异常': '服务处理失败，请稍后重试',
  // === 前端本地错误关键词 ===
  '网络请求失败': '网络异常，请检查网络连接后重试',
  '请求超时': '服务繁忙，请稍后重试',
  '请求已取消': '已取消操作',
  // === 旧后端兼容（服务名为 "矢量化服务" / "超分服务" 的历史消息）===
  '矢量化服务不可用': '转换服务暂时不可用，请稍后重试',
  '超分服务不可用': '超分服务暂时不可用，请稍后重试',
};

/**
 * 将原始错误消息映射为友好文案。
 *
 * 匹配规则：按 ERROR_MESSAGES 的键顺序做【包含匹配】，命中即返回。
 * 未命中则返回原消息（兜底）；空消息返回通用文案。
 *
 * @param message 原始错误消息，可能来自后端也可能来自前端本地
 * @returns 面向用户的友好文案
 */
export function mapErrorMessage(message: string | null | undefined): string {
  if (!message) return '操作失败，请稍后重试';
  for (const [key, friendly] of Object.entries(ERROR_MESSAGES)) {
    if (message.includes(key)) return friendly;
  }
  return message;
}