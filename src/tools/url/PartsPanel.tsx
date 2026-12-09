import { useMemo, useState } from 'react';
import { CopyButton, ErrorBanner, Pane } from '../../components/ui';
import { buildUrlParts, parseUrlParts, type UrlParts } from './core';

function Field({
  label,
  value,
  onChange,
  placeholder,
  width,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  width?: string;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-extrabold" style={{ color: 'var(--muted)' }}>
        {label}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        spellCheck={false}
        className={`input ${width ?? ''}`}
      />
    </label>
  );
}

export default function UrlPartsPanel({
  initialUrl,
  onUrlChange,
}: {
  initialUrl: string;
  onUrlChange: (url: string) => void;
}) {
  const [raw, setRaw] = useState(initialUrl);
  const [parts, setParts] = useState<UrlParts | null>(() => {
    const r = parseUrlParts(initialUrl);
    return r.ok ? r.value : null;
  });
  const [error, setError] = useState('');

  const parse = (value: string) => {
    const r = parseUrlParts(value);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setError('');
    setParts(r.value);
  };

  const rebuilt = useMemo(() => (parts ? buildUrlParts(parts) : ''), [parts]);

  const patch = (next: Partial<UrlParts>) => {
    setParts((prev) => (prev ? { ...prev, ...next } : prev));
  };

  const patchParam = (index: number, key: 'key' | 'value', value: string) => {
    setParts((prev) => {
      if (!prev) return prev;
      const params = prev.params.map((p, i) => (i === index ? { ...p, [key]: value } : p));
      return { ...prev, params };
    });
  };

  const addParam = () => {
    setParts((prev) => (prev ? { ...prev, params: [...prev.params, { key: '', value: '' }] } : prev));
  };

  const removeParam = (index: number) => {
    setParts((prev) =>
      prev ? { ...prev, params: prev.params.filter((_, i) => i !== index) } : prev,
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <Pane label="网址">
        <div className="flex flex-wrap items-center gap-2 p-3">
          <input
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value);
              onUrlChange(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') parse(raw);
            }}
            placeholder="https://example.com/path?a=1#top"
            spellCheck={false}
            className="input min-w-0 flex-1"
          />
          <button type="button" className="btn btn-primary" onClick={() => parse(raw)}>
            解析
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setRaw('');
              onUrlChange('');
              setParts(null);
              setError('');
            }}
          >
            清空
          </button>
        </div>
      </Pane>

      <ErrorBanner message={error} />

      {parts ? (
        <div className="panel p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="协议" value={parts.protocol} onChange={(v) => patch({ protocol: v })} />
            <Field label="主机 / 域名" value={parts.host} onChange={(v) => patch({ host: v })} />
            <Field
              label="端口"
              value={parts.port}
              onChange={(v) => patch({ port: v })}
              placeholder="默认"
              width="max-w-32"
            />
            <Field label="用户名" value={parts.username} onChange={(v) => patch({ username: v })} />
            <Field label="密码" value={parts.password} onChange={(v) => patch({ password: v })} />
            <Field
              label="锚点（# 后面）"
              value={parts.hash}
              onChange={(v) => patch({ hash: v })}
              placeholder="section"
            />
            <div className="sm:col-span-2 lg:col-span-3">
              <Field label="路径" value={parts.pathname} onChange={(v) => patch({ pathname: v })} />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold" style={{ color: 'var(--muted)' }}>
              查询参数（{parts.params.length}）
            </span>
            <button type="button" className="btn btn-sm" onClick={addParam}>
              + 添加参数
            </button>
          </div>

          {parts.params.length === 0 ? (
            <p className="mt-2 text-xs" style={{ color: 'var(--muted)' }}>
              这个网址没有查询参数。
            </p>
          ) : (
            <div className="mt-2 flex flex-col gap-2">
              {parts.params.map((param, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    value={param.key}
                    onChange={(e) => patchParam(index, 'key', e.target.value)}
                    placeholder="名称"
                    spellCheck={false}
                    className="input min-w-0 flex-1"
                  />
                  <input
                    value={param.value}
                    onChange={(e) => patchParam(index, 'value', e.target.value)}
                    placeholder="值"
                    spellCheck={false}
                    className="input min-w-0 flex-[2]"
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    title="删除这个参数"
                    aria-label="删除这个参数"
                    onClick={() => removeParam(index)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="hr-top mt-5 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold" style={{ color: 'var(--muted)' }}>
                还原的网址
              </span>
              <CopyButton text={rebuilt} />
            </div>
            <code className="mt-2 block break-all text-sm" style={{ color: 'var(--ink-strong)' }}>
              {rebuilt || '—'}
            </code>
          </div>
        </div>
      ) : (
        <div className="notice">输入完整网址后点「解析」，就能逐项查看和修改。</div>
      )}
    </div>
  );
}
