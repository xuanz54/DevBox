import type { ReactNode } from 'react';
import { CopyButton, Pane, ToolPage } from '../components/ui';
import { useThemeStore, type Theme } from '../stores/theme';
import { useUiStore, ZOOM_OPTIONS } from '../stores/ui';
import pkg from '../../package.json';

const REPO_URL = 'https://github.com/xuanz54/DevBox';

const THEME_OPTIONS: { value: Theme; label: string; desc: string }[] = [
  { value: 'system', label: '跟随系统', desc: '随操作系统的深浅色设置自动切换' },
  { value: 'light', label: '浅色', desc: '始终使用浅色界面' },
  { value: 'dark', label: '深色', desc: '始终使用深色界面' },
];

function isNative(): boolean {
  return typeof window.NL_APPID === 'string';
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      className="flex items-center justify-between gap-4 py-2 text-sm"
      style={{ borderBottom: '1px solid var(--line)' }}
    >
      <span className="shrink-0 text-xs" style={{ color: 'var(--muted)' }}>
        {label}
      </span>
      <span className="min-w-0 truncate text-right">{children}</span>
    </div>
  );
}

export default function Settings() {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const zoom = useUiStore((s) => s.zoom);
  const setZoom = useUiStore((s) => s.setZoom);
  const native = isNative();
  const version = native ? window.NL_APPVERSION : pkg.version;

  return (
    <ToolPage title="设置" desc="外观与关于信息">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <Pane label="外观">
          <div className="p-4">
            <div className="text-sm font-bold" style={{ color: 'var(--ink-strong)' }}>
              主题
            </div>
            <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
              「跟随系统」会随操作系统的深浅色设置自动切换；右上角按钮可快速切换浅色 / 深色
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {THEME_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setTheme(o.value)}
                  title={o.desc}
                  className={theme === o.value ? 'btn btn-primary' : 'btn'}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div className="hr-top mx-4 mb-4 pt-4">
            <div className="text-sm font-bold" style={{ color: 'var(--ink-strong)' }}>
              界面缩放
            </div>
            <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
              按比例放大或缩小整个界面，屏幕较小或视力不便时更舒服；选择会记住
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {ZOOM_OPTIONS.map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoom(z)}
                  aria-pressed={zoom === z}
                  className={zoom === z ? 'btn btn-primary' : 'btn'}
                >
                  {z}%
                </button>
              ))}
            </div>
          </div>
        </Pane>

        <Pane label="关于">
          <div className="p-4">
            <InfoRow label="应用版本">{version}</InfoRow>
            <InfoRow label="GitHub 仓库">
              <span className="inline-flex min-w-0 items-center gap-2">
                <a href={REPO_URL} className="link truncate">
                  github.com/xuanz54/DevBox
                </a>
                <CopyButton text={REPO_URL} label="复制" />
              </span>
            </InfoRow>
            <InfoRow label="运行环境">
              {native ? '原生应用' : '浏览器开发模式'}
            </InfoRow>
            {native && <InfoRow label="系统">{window.NL_OS}</InfoRow>}
            {native && <InfoRow label="框架版本">{window.NL_VERSION}</InfoRow>}
            <p
              className="mt-3 border-t pt-3 text-xs"
              style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
            >
              DevBox · 本地优先的开发者工具箱，所有数据在本地处理，无需联网。
            </p>
          </div>
        </Pane>
      </div>
    </ToolPage>
  );
}
