/**
 * 全局常量。
 */

/** 进度条动画最小展示时长（毫秒）—— 保证粒子消散 + 重组完整播完 */
export const MIN_PROGRESS_MS = 3200;
/** 等粒子重组动画完整播完（regather 3.2s + 缓冲） */
export const REGATHER_WAIT_MS = 3500;

/** 进度条到 100% 后的缓冲时长（毫秒）—— 避免结果瞬间闪现 */
export const PROGRESS_FINISH_BUFFER_MS = 3500;

/** 常见错误文案映射 */
export const ERROR_MESSAGES: Record<string, string> = {
  '网络请求失败': '网络异常，请检查网络后重试',
  '请求超时': '服务繁忙，建议稍后重试',
  '请求已取消': '已取消操作',
};