import { request } from './client';
import type { StatsOverview } from '@/types/api';

/** 平台统计概览 */
export function getStatsOverview() {
  return request<StatsOverview>('/api/stats/overview');
}