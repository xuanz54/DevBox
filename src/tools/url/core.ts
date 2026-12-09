import { err, ok, type Result } from '../../lib/result';

export function encodeUrl(input: string): string {
  return encodeURIComponent(input);
}

export function decodeUrl(input: string): Result<string, string> {
  if (!input) return err('输入为空');
  try {
    return ok(decodeURIComponent(input));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return err(`解码失败：${msg}`);
  }
}

export function tryParseQueryString(input: string): Result<Record<string, string>, string> {
  const raw = input.trim();
  if (!raw) return err('输入为空');
  const withoutHash = raw.startsWith('#') ? raw.slice(1) : raw;
  const qIndex = withoutHash.indexOf('?');
  const qs = qIndex >= 0 ? withoutHash.slice(qIndex + 1) : withoutHash;
  if (!qs) return err('未找到查询串');
  const out: Record<string, string> = {};
  for (const pair of qs.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const k = eq >= 0 ? pair.slice(0, eq) : pair;
    const v = eq >= 0 ? pair.slice(eq + 1) : '';
    try {
      out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
    } catch {
      out[k] = v;
    }
  }
  return ok(out);
}

export interface UrlParam {
  key: string;
  value: string;
}

export interface UrlParts {
  /** 不含末尾冒号，如 https */
  protocol: string;
  username: string;
  password: string;
  /** 不含端口 */
  host: string;
  /** 空字符串表示默认端口 */
  port: string;
  pathname: string;
  params: UrlParam[];
  /** 不含前导 # */
  hash: string;
}

const SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

export function parseUrlParts(input: string): Result<UrlParts, string> {
  const raw = input.trim();
  if (!raw) return err('输入为空');

  // 没写协议时按 https 处理，方便直接粘贴 github.com/xuanz54/DevBox?a=1
  const candidate = SCHEME_RE.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return err('无法解析这个网址');
  }

  const params: UrlParam[] = [];
  url.searchParams.forEach((value, key) => {
    params.push({ key, value });
  });

  return ok({
    protocol: url.protocol.replace(/:$/, ''),
    username: url.username,
    password: url.password,
    host: url.hostname,
    port: url.port,
    pathname: url.pathname,
    params,
    hash: url.hash.replace(/^#/, ''),
  });
}

export function buildUrlParts(parts: UrlParts): string {
  const protocol = parts.protocol.replace(/:$/, '').trim();
  const auth = parts.username
    ? `${parts.username}${parts.password ? `:${parts.password}` : ''}@`
    : '';
  const port = parts.port.trim() ? `:${parts.port.trim()}` : '';
  let pathname = parts.pathname.trim();
  if (parts.host && pathname && !pathname.startsWith('/')) pathname = `/${pathname}`;

  const search = new URLSearchParams();
  for (const { key, value } of parts.params) {
    if (!key && !value) continue;
    search.append(key, value);
  }
  const qs = search.toString();
  const hash = parts.hash.replace(/^#/, '');

  if (!parts.host) {
    return `${protocol}:${pathname}${qs ? `?${qs}` : ''}${hash ? `#${hash}` : ''}`;
  }
  return `${protocol}://${auth}${parts.host}${port}${pathname}${qs ? `?${qs}` : ''}${
    hash ? `#${hash}` : ''
  }`;
}

