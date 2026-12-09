import { useMemo, useState } from 'react';
import { CopyButton, ErrorBanner, Pane, TextArea, ToolPage, btn } from '../../components/ui';
import { decodeUrl, encodeUrl, tryParseQueryString } from './core';
import UrlPartsPanel from './PartsPanel';

type Mode = 'encode' | 'decode' | 'query' | 'parts';

export default function UrlTool() {
  const [mode, setMode] = useState<Mode>('encode');
  const [input, setInput] = useState('https://github.com/xuanz54/DevBox?q=中文 key&lang=zh-CN');

  const result = useMemo<{ ok: boolean; value?: string; error?: string }>(() => {
    if (mode === 'encode') return { ok: true, value: encodeUrl(input) };
    if (mode === 'decode') {
      const r = decodeUrl(input);
      return r.ok ? { ok: true, value: r.value } : { ok: false, error: r.error };
    }
    if (mode === 'query') {
      const r = tryParseQueryString(input);
      return r.ok
        ? { ok: true, value: JSON.stringify(r.value, null, 2) }
        : { ok: false, error: r.error };
    }
    return { ok: true, value: '' };
  }, [mode, input]);

  const output = result.ok ? (result.value ?? '') : '';
  const error = result.ok ? '' : (result.error ?? '');

  return (
    <ToolPage
      title="URL 编解码"
      desc="网址编解码与拆解：把中文、空格等特殊字符转成 %XX 形式，或还原回来；也能拆出协议、域名、路径和查询参数逐项查看修改"
      actions={
        <>
          <div className="seg">
            {(
              [
                ['encode', '编码'],
                ['decode', '解码'],
                ['query', '查询串'],
                ['parts', '拆解'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`seg-btn${mode === m ? ' seg-on' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
          {mode === 'parts' ? null : <CopyButton text={output} />}
        </>
      }
    >
      <ErrorBanner message={mode === 'parts' ? '' : error} />

      {mode === 'parts' ? (
        <UrlPartsPanel initialUrl={input} onUrlChange={setInput} />
      ) : (
        <>
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-4">
            <Pane label="输入" className="min-h-64">
              <TextArea value={input} onChange={setInput} />
            </Pane>
            <Pane label="输出" className="min-h-64">
              <TextArea value={output} readOnly />
            </Pane>
          </div>
          <button type="button" className={`${btn()} mt-3`} onClick={() => setInput('')}>
            清空
          </button>
        </>
      )}
    </ToolPage>
  );
}
