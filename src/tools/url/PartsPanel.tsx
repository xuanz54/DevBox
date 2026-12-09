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
      <Pane label="网址" className="shrink-0">
        <div className="flex flex-col gap-2.5 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={raw}
              onChange={(e) => {
                setRaw(e.target.value);
                onUrlChange(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') parse(raw);
              }}
              placeholder="https://github.com/xuanz54/DevBox?tab=readme-ov-file#readme"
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
          {parts ? (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="section-title">还原的网址</span>
                <CopyButton text={rebuilt} />
              </div>
              <code className="url-result">{rebuilt || '—'}</code>
            </div>
          ) : null}
        </div>
      </Pane>

      <ErrorBanner message={error} />

      {parts ? (
        <div className="flex flex-col gap-4">
          <div className="panel flex shrink-0 flex-col gap-4 p-4">
            <section>
              <div className="section-title mb-2.5">基础信息</div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="协议" value={parts.protocol} onChange={(v) => patch({ protocol: v })} />
                <Field
                  label="主机 / 域名"
                  value={parts.host}
                  onChange={(v) => patch({ host: v })}
                />
                <Field
                  label="端口"
                  value={parts.port}
                  onChange={(v) => patch({ port: v })}
                  placeholder="默认"
                  width="max-w-32"
                />
                <Field
                  label="用户名"
                  value={parts.username}
                  onChange={(v) => patch({ username: v })}
                  placeholder="可选"
                />
                <Field
                  label="密码"
                  value={parts.password}
                  onChange={(v) => patch({ password: v })}
                  placeholder="可选"
                />
              </div>
            </section>

            <section className="hr-top pt-4">
              <div className="section-title mb-2.5">路径与锚点</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="路径"
                  value={parts.pathname}
                  onChange={(v) => patch({ pathname: v })}
                  placeholder="/xuanz54/DevBox"
                />
                <Field
                  label="锚点（# 后面）"
                  value={parts.hash}
                  onChange={(v) => patch({ hash: v })}
                  placeholder="readme"
                />
              </div>
            </section>

            <section className="hr-top pt-4">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="section-title">
                  查询参数
                  <span className="ml-1.5 text-xs font-normal" style={{ color: 'var(--muted)' }}>
                    {parts.params.length} 个
                  </span>
                </span>
                <button type="button" className="btn btn-sm" onClick={addParam}>
                  + 添加参数
                </button>
              </div>

              {parts.params.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  这个网址没有查询参数，点「添加参数」可以补一个。
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {parts.params.map((param, index) => (
                    <div key={index} className="param-row">
                      <span className="param-idx">{index + 1}</span>
                      <input
                        value={param.key}
                        onChange={(e) => patchParam(index, 'key', e.target.value)}
                        placeholder="名称"
                        spellCheck={false}
                        aria-label={`第 ${index + 1} 个参数的名称`}
                        className="input min-w-0 flex-1"
                      />
                      <input
                        value={param.value}
                        onChange={(e) => patchParam(index, 'value', e.target.value)}
                        placeholder="值"
                        spellCheck={false}
                        aria-label={`第 ${index + 1} 个参数的值`}
                        className="input min-w-0 flex-[2]"
                      />
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm"
                        title="删除这个参数"
                        aria-label={`删除第 ${index + 1} 个参数`}
                        onClick={() => removeParam(index)}
                      >
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M4 7h16M9.5 7V5.5A1.5 1.5 0 0 1 11 4h2a1.5 1.5 0 0 1 1.5 1.5V7M6.5 7l.8 12.1a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9L17.5 7" />
                          <path d="M10 11v6M14 11v6" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        <div className="notice">输入完整网址后点「解析」，就能逐项查看和修改。</div>
      )}
    </div>
  );
}
