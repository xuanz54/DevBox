import { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorBanner, ToolPage, btn } from '../../components/ui';
import Select from '../../components/Select';
import {
  CURRENCIES,
  FX_BASE,
  FX_CACHE_KEY,
  convert,
  findCurrency,
  formatMoney,
  formatRate,
  fxLatestUrl,
  isCacheStale,
  parseAmount,
  parseFxApiResponse,
  parseSnapshot,
  unitRate,
  type FxSnapshot,
} from './core';

const CURRENCY_OPTIONS = CURRENCIES.map((cur) => ({
  value: cur.code,
  label: `${cur.code} · ${cur.name}`,
}));

interface SelectProps {
  value: string;
  onChange: (code: string) => void;
  id?: string;
}

function CurrencySelect({ value, onChange, id }: SelectProps) {
  return (
    <Select
      id={id}
      value={value}
      options={CURRENCY_OPTIONS}
      onChange={onChange}
      ariaLabel="选择币种"
    />
  );
}

function readCache(): FxSnapshot | null {
  try {
    const parsed = parseSnapshot(localStorage.getItem(FX_CACHE_KEY));
    return parsed.ok ? parsed.value : null;
  } catch {
    return null;
  }
}

function writeCache(snapshot: FxSnapshot): void {
  try {
    localStorage.setItem(FX_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    /* storage may be full or blocked; cache is best-effort */
  }
}

export default function ExchangeTool() {
  const [amountText, setAmountText] = useState('100');
  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState('CNY');
  const [snapshot, setSnapshot] = useState<FxSnapshot | null>(() => readCache());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(fxLatestUrl(FX_BASE));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = parseFxApiResponse(await res.json());
      if (!parsed.ok) throw new Error(parsed.error);
      const next: FxSnapshot = {
        base: parsed.value.base,
        date: parsed.value.date,
        rates: parsed.value.rates,
        fetchedAt: Date.now(),
      };
      setSnapshot(next);
      writeCache(next);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(
        `获取汇率失败（${msg}）。请检查网络连接后重试。` +
          (readCache() ? '当前展示的是上次缓存的汇率。' : ''),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = readCache();
    if (cached) setSnapshot(cached);
    if (!cached || isCacheStale(cached.fetchedAt)) {
      void refresh();
    }
  }, [refresh]);

  const amountParsed = useMemo(() => parseAmount(amountText), [amountText]);

  const converted = useMemo(() => {
    if (!snapshot || !amountParsed.ok) return null;
    return convert(amountParsed.value, from, to, snapshot.rates);
  }, [snapshot, amountParsed, from, to]);

  const rate = useMemo(() => {
    if (!snapshot) return null;
    return unitRate(from, to, snapshot.rates);
  }, [snapshot, from, to]);

  const stale = snapshot ? isCacheStale(snapshot.fetchedAt) : true;

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const toDef = findCurrency(to);

  return (
    <ToolPage
      title="汇率换算"
      desc="实时汇率换算（含新台币等常用币种，每日更新）；缓存后离线可用"
      actions={
        <button type="button" className={btn()} onClick={() => void refresh()} disabled={loading}>
          {loading ? '刷新中…' : '刷新汇率'}
        </button>
      }
    >
      <ErrorBanner message={error} />

      {!snapshot && !loading && !error ? (
        <div className="notice">正在准备汇率数据…</div>
      ) : null}

      {snapshot && stale && !error ? (
        <div className="notice notice-warn">
          缓存的汇率已超过 24 小时，可能不是最新，点右上角「刷新汇率」获取当前数据。
        </div>
      ) : null}

      <div className="mx-auto w-full max-w-xl">
        <div className="panel p-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-extrabold" style={{ color: 'var(--muted)' }}>
              金额
            </span>
            <input
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              inputMode="decimal"
              spellCheck={false}
              placeholder="输入金额"
              className="input text-base"
            />
          </label>

          <div
            className="mt-4 grid items-end gap-2"
            style={{ gridTemplateColumns: '1fr auto 1fr' }}
          >
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs font-extrabold" style={{ color: 'var(--muted)' }}>
                从
              </span>
              <CurrencySelect value={from} onChange={setFrom} />
            </label>
            <button
              type="button"
              onClick={swap}
              title="交换币种"
              aria-label="交换币种"
              className="swap-btn"
            >
              ⇄
            </button>
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs font-extrabold" style={{ color: 'var(--muted)' }}>
                到
              </span>
              <CurrencySelect value={to} onChange={setTo} />
            </label>
          </div>

          <div className="mt-5 hr-top pt-4">
            {amountParsed.ok && converted?.ok ? (
              <>
                <div
                  className="text-[32px] font-black tracking-tight"
                  style={{ color: 'var(--ink-strong)', lineHeight: 1.15 }}
                >
                  {formatMoney(converted.value, to)}{' '}
                  <span className="text-base font-extrabold" style={{ color: 'var(--muted)' }}>
                    {to}
                  </span>
                </div>
                <div className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
                  {toDef?.name}
                </div>
              </>
            ) : (
              <div
                className="text-[32px] font-black tracking-tight"
                style={{ color: 'var(--line-strong)', lineHeight: 1.15 }}
              >
                —
              </div>
            )}

            <div
              className="mt-3 flex flex-col gap-1 text-xs"
              style={{ color: 'var(--muted)' }}
            >
              {rate?.ok ? (
                <div>
                  汇率：1 {from} = {formatRate(rate.value)} {to}
                </div>
              ) : (
                <div>汇率：—</div>
              )}
              {snapshot ? (
                <div>
                  数据日期：{snapshot.date}（每日更新）
                  {stale ? ' · 已过期' : ''}
                </div>
              ) : (
                <div>数据日期：—</div>
              )}
            </div>
          </div>
        </div>

        <p className="mt-3 text-center text-xs" style={{ color: 'var(--muted)' }}>
          汇率来源于{' '}
          <a href="https://www.exchangerate-api.com" className="link">
            ExchangeRate-API
          </a>
          （免费开放接口，无需 API Key），仅在刷新时联网；换算计算全部在本地完成。
        </p>
      </div>
    </ToolPage>
  );
}
