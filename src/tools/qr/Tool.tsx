import { useCallback, useEffect, useRef, useState } from 'react';
import { CopyButton, ErrorBanner, Pane, TextArea, ToolPage, btn, saveImageFile } from '../../components/ui';
import { type EcLevel, generateQrDataUrl } from './core';
import { decodeQrImageFile } from './decode';

const EC_LEVELS: { key: EcLevel; label: string }[] = [
  { key: 'L', label: 'L（约 7%）' },
  { key: 'M', label: 'M（约 15%）' },
  { key: 'Q', label: 'Q（约 25%）' },
  { key: 'H', label: 'H（约 30%）' },
];

type Tab = 'gen' | 'read';

function GenPanel() {
  const [text, setText] = useState('https://github.com/xuanz54/DevBox');
  const [size, setSize] = useState(280);
  const [ec, setEc] = useState<EcLevel>('M');
  const [dark, setDark] = useState('#000000');
  const [light, setLight] = useState('#ffffff');
  const [dataUrl, setDataUrl] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const debounce = useRef<number | null>(null);

  useEffect(() => {
    if (debounce.current) window.clearTimeout(debounce.current);
    debounce.current = window.setTimeout(() => {
      setError('');
      if (!text.trim()) {
        setDataUrl('');
        return;
      }
      void generateQrDataUrl(text, { size, errorCorrectionLevel: ec, dark, light }).then(
        (r) => {
          if (r.ok) setDataUrl(r.value);
          else {
            setDataUrl('');
            setError(r.error);
          }
        },
      );
    }, 250);
    return () => {
      if (debounce.current) window.clearTimeout(debounce.current);
    };
  }, [text, size, ec, dark, light]);

  const doSave = async () => {
    if (!dataUrl) return;
    const okSave = await saveImageFile('qr.png', dataUrl);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1200);
    if (!okSave) setError('保存失败');
  };

  return (
    <>
      <ErrorBanner message={error} />

      <div className="mb-4 flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs opacity-50">尺寸 px</span>
          <input
            type="number"
            min={96}
            max={1024}
            step={8}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="input w-24"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs opacity-50">容错级别</span>
          <select
            value={ec}
            onChange={(e) => setEc(e.target.value as EcLevel)}
            className="input"
          >
            {EC_LEVELS.map((l) => (
              <option key={l.key} value={l.key}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs opacity-50">前景色</span>
          <input
            type="color"
            value={dark}
            onChange={(e) => setDark(e.target.value)}
            className="swatch"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs opacity-50">背景色</span>
          <input
            type="color"
            value={light}
            onChange={(e) => setLight(e.target.value)}
            className="swatch"
          />
        </label>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-2">
        <div className="pane">
          <div className="pane-head">内容</div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            className="min-h-40 w-full flex-1 resize-none bg-transparent px-3 py-2 font-mono text-sm outline-none"
          />
        </div>
        <div className="panel p-6 flex flex-col items-center justify-center">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt="二维码"
              width={Math.min(size, 320)}
              height={Math.min(size, 320)}
              className="rounded-lg shadow"
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
            />
          ) : (
            <span className="text-sm opacity-40">输入内容以生成二维码…</span>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <CopyButton text={text} label="复制内容" />
        <button
          type="button"
          className={btn(true)}
          onClick={() => void doSave()}
          disabled={!dataUrl}
        >
          {saved ? '已保存' : '保存 PNG'}
        </button>
      </div>
    </>
  );
}

function ReadPanel() {
  const [preview, setPreview] = useState('');
  const [decoded, setDecoded] = useState('');
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef('');

  const setPreviewUrl = useCallback((url: string) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = url;
    setPreview(url);
  }, []);

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        setError('请选择图片文件');
        return;
      }
      setFileName(file.name || '剪贴板图片');
      setDecoded('');
      setError('');
      setReading(true);
      setPreviewUrl(URL.createObjectURL(file));
      const result = await decodeQrImageFile(file);
      setReading(false);
      if (result.ok) setDecoded(result.value);
      else setError(result.error);
    },
    [setPreviewUrl],
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (!item.type.startsWith('image/')) continue;
        const file = item.getAsFile();
        if (!file) continue;
        e.preventDefault();
        void handleFile(file);
        break;
      }
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [handleFile]);

  const fromClipboard = async () => {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (!type) continue;
        const blob = await item.getType(type);
        await handleFile(new File([blob], 'clipboard.png', { type }));
        return;
      }
      setError('剪贴板里没有图片');
    } catch {
      setError('无法读取剪贴板，请先把图片保存到本地再选择，或直接按 Ctrl+V 粘贴');
    }
  };

  const clear = () => {
    setPreviewUrl('');
    setDecoded('');
    setError('');
    setFileName('');
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />

      <ErrorBanner message={error} />

      <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-2">
        <div
          className={`drop-zone${dragging ? ' is-dragging' : ''}${reading ? ' is-reading' : ''}`}
          role="button"
          tabIndex={0}
          aria-label="选择二维码图片"
          title="点击选择图片，也可以拖入"
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void handleFile(file);
          }}
        >
          {preview ? (
            <img
              src={preview}
              alt="待识别的图片"
              className="max-h-72 max-w-full rounded-lg"
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-center">
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                aria-hidden="true"
                style={{ color: 'var(--muted)' }}
              >
                <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
                <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
              </svg>
              <p className="text-sm font-bold">拖入图片，或点击选择</p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                支持 PNG / JPG / WebP，也可以按 Ctrl+V 粘贴截图
              </p>
            </div>
          )}
          {preview ? (
            <span className="drop-zone-name">
              {fileName} · 点击可换一张
            </span>
          ) : null}
          {reading ? (
            <span className="drop-zone-busy">
              <span className="spinner" aria-hidden="true" />
              识别中…
            </span>
          ) : null}
        </div>

        <Pane label="识别结果" className="min-h-64">
          <TextArea
            value={reading ? '' : decoded}
            readOnly
            placeholder={
              reading ? '正在识别图片中的二维码…' : '识别到的二维码内容会显示在这里'
            }
          />
        </Pane>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={btn()} onClick={() => void fromClipboard()} disabled={reading}>
          从剪贴板粘贴
        </button>
        <CopyButton text={decoded} label="复制结果" />
        <button
          type="button"
          className={btn()}
          onClick={clear}
          disabled={!preview && !decoded && !error}
        >
          清空
        </button>
      </div>
    </>
  );
}

export default function QrTool() {
  const [tab, setTab] = useState<Tab>('gen');

  return (
    <ToolPage
      title="二维码"
      desc="生成二维码，或从图片 / 剪贴板里识别二维码内容，全部在本地完成"
      actions={
        <div className="seg">
          {(
            [
              ['gen', '生成'],
              ['read', '识别'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`seg-btn${tab === key ? ' seg-on' : ''}`}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      {tab === 'gen' ? <GenPanel /> : <ReadPanel />}
    </ToolPage>
  );
}
