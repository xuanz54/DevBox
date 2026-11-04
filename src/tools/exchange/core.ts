import { err, ok, type Result } from '../../lib/result';

export interface CurrencyDef {
  code: string;
  name: string;
  decimals: number;
}

const c = (code: string, name: string, decimals = 2): CurrencyDef => ({
  code,
  name,
  decimals,
});

export const CURRENCIES: CurrencyDef[] = [
  c('CNY', '人民币'),
  c('USD', '美元'),
  c('EUR', '欧元'),
  c('JPY', '日元', 0),
  c('GBP', '英镑'),
  c('HKD', '港元'),
  c('TWD', '新台币'),
  c('KRW', '韩元', 0),
  c('SGD', '新加坡元'),
  c('AUD', '澳元'),
  c('CAD', '加元'),
  c('CHF', '瑞士法郎'),
  c('NZD', '新西兰元'),
  c('THB', '泰铢'),
  c('MYR', '马来西亚林吉特'),
  c('VND', '越南盾', 0),
  c('AED', '阿联酋迪拉姆'),
];

export function findCurrency(code: string): CurrencyDef | undefined {
  return CURRENCIES.find((cur) => cur.code === code);
}

export interface FxSnapshot {
  base: string;
  date: string;
  rates: Record<string, number>;
  fetchedAt: number;
}

export const FX_CACHE_KEY = 'devbox.fx.v2';
export const FX_STALE_HOURS = 24;
export const FX_API_BASE = 'https://open.er-api.com/v6/latest';
export const FX_BASE = 'USD';

export function fxLatestUrl(base: string = FX_BASE): string {
  return `${FX_API_BASE}/${encodeURIComponent(base)}`;
}

export interface FxApiPayload {
  base: string;
  date: string;
  rates: Record<string, number>;
}

/** 解析 open.er-api.com 的 /v6/latest/{base} 响应。 */
export function parseFxApiResponse(data: unknown): Result<FxApiPayload> {
  if (typeof data !== 'object' || data === null) return err('接口返回格式异常');
  const obj = data as Record<string, unknown>;
  if (obj.result !== 'success') {
    const type = typeof obj['error-type'] === 'string' ? obj['error-type'] : 'unknown';
    return err(`接口返回错误：${type}`);
  }
  const base = typeof obj.base_code === 'string' ? obj.base_code : '';
  if (base === '') return err('接口返回格式异常');

  const unix = obj.time_last_update_unix;
  if (typeof unix !== 'number' || !Number.isFinite(unix) || unix <= 0) {
    return err('接口返回格式异常');
  }
  const date = new Date(unix * 1000).toISOString().slice(0, 10);

  const ratesRaw = obj.rates;
  if (typeof ratesRaw !== 'object' || ratesRaw === null) return err('接口返回格式异常');
  const rates: Record<string, number> = {};
  for (const [code, value] of Object.entries(ratesRaw as Record<string, unknown>)) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      rates[code] = value;
    }
  }
  if (Object.keys(rates).length === 0) return err('接口未返回汇率数据');

  return ok({ base, date, rates: normalizeRates(base, rates) });
}

export function normalizeRates(
  base: string,
  rates: Record<string, number>,
): Record<string, number> {
  return { ...rates, [base]: 1 };
}

export function convert(
  amount: number,
  from: string,
  to: string,
  rates: Record<string, number>,
): Result<number> {
  if (!Number.isFinite(amount)) return err('金额不是有效数字');
  const fromRate = rates[from];
  const toRate = rates[to];
  if (fromRate == null || !Number.isFinite(fromRate) || fromRate <= 0) {
    return err(`缺少 ${from} 的汇率数据`);
  }
  if (toRate == null || !Number.isFinite(toRate) || toRate <= 0) {
    return err(`缺少 ${to} 的汇率数据`);
  }
  return ok((amount * toRate) / fromRate);
}

export function unitRate(
  from: string,
  to: string,
  rates: Record<string, number>,
): Result<number> {
  return convert(1, from, to, rates);
}

export function parseAmount(text: string): Result<number> {
  const trimmed = text.trim();
  if (trimmed === '') return err('请输入金额');
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return err('金额不是有效数字');
  return ok(value);
}

export function formatMoney(value: number, code: string): string {
  const decimals = findCurrency(code)?.decimals ?? 2;
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatRate(rate: number): string {
  if (!Number.isFinite(rate)) return '—';
  const abs = Math.abs(rate);
  let digits: number;
  if (abs === 0) digits = 2;
  else if (abs >= 100) digits = 2;
  else if (abs >= 1) digits = 4;
  else digits = 6;
  return rate.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function isCacheStale(
  fetchedAt: number,
  now: number = Date.now(),
  maxAgeHours: number = FX_STALE_HOURS,
): boolean {
  if (!Number.isFinite(fetchedAt) || fetchedAt <= 0) return true;
  return now - fetchedAt > maxAgeHours * 3600_000;
}

export function parseSnapshot(raw: string | null): Result<FxSnapshot> {
  if (raw == null || raw === '') return err('没有缓存');
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return err('缓存数据损坏');
  }
  if (typeof data !== 'object' || data === null) return err('缓存数据损坏');
  const obj = data as Record<string, unknown>;
  if (typeof obj.base !== 'string' || obj.base === '') return err('缓存数据损坏');
  if (typeof obj.date !== 'string' || obj.date === '') return err('缓存数据损坏');
  if (typeof obj.fetchedAt !== 'number') return err('缓存数据损坏');
  const ratesRaw = obj.rates;
  if (typeof ratesRaw !== 'object' || ratesRaw === null) return err('缓存数据损坏');
  const rates: Record<string, number> = {};
  for (const [code, value] of Object.entries(ratesRaw as Record<string, unknown>)) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      rates[code] = value;
    }
  }
  return ok({ base: obj.base, date: obj.date, rates, fetchedAt: obj.fetchedAt });
}
