import { useMemo, useState } from 'react';
import { CopyButton, ErrorBanner, ToolPage, btn } from '../../components/ui';
import { pickGlobalColor } from '../../lib/screen-color';
import {
  contrastRatio,
  formatHsl,
  formatRgb,
  parseColor,
  rgbToHex,
  rgbToHsl,
  wcagRating,
  type Rgb,
} from './core';

const RATING_META: Record<string, { label: string; cls: string }> = {
  AAA: { label: 'AAA（≥7:1）', cls: 'bg-[var(--green)] text-white' },
  'AA': { label: 'AA（≥4.5:1）', cls: 'bg-[var(--green-soft)] text-[var(--green-ink)]' },
  'AA-Large': { label: 'AA 大字号（≥3:1）', cls: 'bg-[var(--amber-soft)] text-[var(--amber-ink)]' },
  'Fail': { label: '未达标', cls: 'bg-[var(--danger-soft)] text-[var(--danger)]' },
};

function SwatchRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="opacity-60">{label}</span>
      <div className="flex items-center gap-2">
        <CopyButton text={value} label="复制" />
        <code className="font-mono">{value}</code>
      </div>
    </div>
  );
}

export default function ColorTool() {
  const [input, setInput] = useState('#6366f1');
  const [colorA, setColorA] = useState('#ffffff');
  const [colorB, setColorB] = useState('#1f2937');
  const [picking, setPicking] = useState(false);
  const [pickError, setPickError] = useState('');

  const parsed = useMemo(() => parseColor(input), [input]);
  const hex = parsed.ok ? rgbToHex(parsed.value) : '';
  const hsl = parsed.ok ? rgbToHsl(parsed.value) : null;
  const parsedA = useMemo(() => parseColor(colorA), [colorA]);
  const parsedB = useMemo(() => parseColor(colorB), [colorB]);
  const ratio =
    parsedA.ok && parsedB.ok ? contrastRatio(parsedA.value, parsedB.value) : null;
  const rating = ratio !== null ? wcagRating(ratio) : null;

  const displayRgb = (rgb: Rgb): string => rgbToHex(rgb);

  const handlePick = async () => {
    if (picking) return;
    setPickError('');
    setPicking(true);
    try {
      const value = await pickGlobalColor();
      if (value) setInput(value);
    } catch (err) {
      setPickError(err instanceof Error ? err.message : '取色失败，请重试');
    } finally {
      setPicking(false);
    }
  };

  return (
    <ToolPage
      title="颜色工具"
      desc="颜色格式互转与对比度检查：HEX（十六进制如 #6366f1）、RGB（红绿蓝三原色数值）、HSL（色相/饱和度/亮度）互转；对比度用 WCAG（网页内容无障碍指南）标准，≥4.5:1 适合正文、≥3:1 适合大字或图形。桌面版可点「屏幕取色」：鼠标可在任意软件上自由移动和点击，浮窗实时显示光标下的颜色，按 Ctrl+Alt+O 取色"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={btn()}
            onClick={handlePick}
            disabled={picking}
            title="隐藏本窗口，在屏幕任意位置移动鼠标取色（Ctrl+Alt+O 确认）"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m2 22 1-1h3l9-9" />
              <path d="M3 21v-3l9-9" />
              <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
            </svg>
            {picking ? '取色中…' : '屏幕取色'}
          </button>
          <input
            type="color"
            value={parsed.ok && /^#[0-9a-f]{6}$/.test(hex) ? hex : '#6366f1'}
            onChange={(e) => setInput(e.target.value)}
            className="swatch"
            title="取色器"
          />
          <button type="button" className={btn()} onClick={() => setInput('#6366f1')}>
            示例
          </button>
        </div>
      }
    >
      <div className="grid min-h-0 flex-1 content-start items-start gap-4 xl:grid-cols-2">
          <div className="panel p-4">
            <div className="mb-3 flex items-center gap-3">
              <span
                className="swatch-lg h-12 w-12 shrink-0"
                style={{ background: parsed.ok ? displayRgb(parsed.value) : 'transparent' }}
              />
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                spellCheck={false}
                className="input flex-1 font-mono"
                placeholder="#6366f1 / rgb(99,102,241) / hsl(239,84%,67%)"
              />
            </div>
            <ErrorBanner message={parsed.ok ? '' : parsed.error} />
            <ErrorBanner message={pickError} />
            {parsed.ok ? (
              <div className="flex flex-col gap-2">
                <SwatchRow label="十六进制 HEX" value={hex} />
                <SwatchRow label="红绿蓝 RGB" value={formatRgb(parsed.value)} />
                {hsl ? <SwatchRow label="色相饱和度亮度 HSL" value={formatHsl(hsl)} /> : null}
              </div>
            ) : null}
          </div>

          <div className="panel p-4">
            <div className="mb-3 text-xs" style={{ color: 'var(--muted)' }}>
              对比度检查（WCAG，网页内容无障碍指南）：检查两个颜色搭配够不够清晰易读
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <input
                type="color"
                value={parsedA.ok ? displayRgb(parsedA.value) : '#ffffff'}
                onChange={(e) => setColorA(e.target.value)}
                className="swatch"
              />
              <input
                value={colorA}
                onChange={(e) => setColorA(e.target.value)}
                spellCheck={false}
                className="input input-sm w-28 font-mono"
              />
              <span style={{ color: 'var(--muted)' }}>vs</span>
              <input
                type="color"
                value={parsedB.ok ? displayRgb(parsedB.value) : '#1f2937'}
                onChange={(e) => setColorB(e.target.value)}
                className="swatch"
              />
              <input
                value={colorB}
                onChange={(e) => setColorB(e.target.value)}
                spellCheck={false}
                className="input input-sm w-28 font-mono"
              />
            </div>
            {ratio !== null && rating ? (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="font-mono text-sm">
                  对比度 <strong>{ratio.toFixed(2)} : 1</strong>
                  <span className="ml-2 text-xs" style={{ color: 'var(--muted)' }}>
                    （数字越大越清晰）
                  </span>
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                    RATING_META[rating]?.cls ?? ''
                  }`}
                >
                  {RATING_META[rating]?.label ?? rating}
                </span>
              </div>
            ) : null}
            {parsedA.ok && parsedB.ok ? (
              <div className="mt-3 grid gap-2 text-xs">
                <div
                  className="rounded-lg p-3"
                  style={{ background: displayRgb(parsedB.value), color: displayRgb(parsedA.value) }}
                >
                  前景 A 在背景 B 上（正常 / 大字号 / 图形）
                </div>
                <div
                  className="rounded-lg p-3"
                  style={{ background: displayRgb(parsedA.value), color: displayRgb(parsedB.value) }}
                >
                  前景 B 在背景 A 上（正常 / 大字号 / 图形）
                </div>
              </div>
            ) : null}
          </div>
      </div>
    </ToolPage>
  );
}