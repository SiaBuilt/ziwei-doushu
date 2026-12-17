/**
 * 命盘记忆：把上一次起盘的 BirthInfo 存在本机 localStorage。
 * 下次打开 /chart 时自动恢复上次的盘（不用重填）。
 *
 * 只存出生信息，不存解读内容；换人重新起盘并通过校验后才覆盖。
 * 解析失败 / localStorage 不可用（无痕模式等）时静默降级为不记忆。
 */
import type { BirthInfo } from './types';

export const CHART_MEMORY_KEY = 'ziwei_last_chart_v1';

export interface ChartMemory {
  birthInfo: BirthInfo;
  savedAt: number;
}

function isPlausibleBirthInfo(b: unknown): b is BirthInfo {
  if (!b || typeof b !== 'object') return false;
  const x = b as Partial<BirthInfo>;
  return (
    typeof x.year === 'number' && x.year >= 1900 && x.year <= 2200 &&
    typeof x.month === 'number' && x.month >= 1 && x.month <= 12 &&
    typeof x.day === 'number' && x.day >= 1 && x.day <= 31 &&
    typeof x.hour === 'number' && x.hour >= 0 && x.hour <= 11 &&
    (x.gender === 'male' || x.gender === 'female')
  );
}

export function saveChartMemory(birthInfo: BirthInfo): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: ChartMemory = { birthInfo, savedAt: Date.now() };
    window.localStorage.setItem(CHART_MEMORY_KEY, JSON.stringify(payload));
  } catch { /* 无痕模式 / Storage 满：静默失败，不挡排盘 */ }
}

export function loadChartMemory(): ChartMemory | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CHART_MEMORY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ChartMemory> | null;
    if (!parsed || !isPlausibleBirthInfo(parsed.birthInfo)) return null;
    return { birthInfo: parsed.birthInfo, savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : 0 };
  } catch {
    return null;
  }
}

export function clearChartMemory(): void {
  if (typeof window === 'undefined') return;
  try { window.localStorage.removeItem(CHART_MEMORY_KEY); } catch { /* ignore */ }
}
