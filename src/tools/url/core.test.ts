import { describe, expect, it } from 'vitest';
import { buildUrlParts, decodeUrl, encodeUrl, parseUrlParts, tryParseQueryString } from './core';

describe('url', () => {
  it('encodes and decodes', () => {
    const s = 'a b&c=中文';
    const enc = encodeUrl(s);
    expect(enc).toContain('%20');
    const r = decodeUrl(enc);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toBe(s);
  });

  it('rejects bad decode', () => {
    expect(decodeUrl('%E0%A4%A').ok).toBe(false);
  });

  it('parses query string', () => {
    const r = tryParseQueryString('https://x.dev/p?a=1&b=%E4%B8%AD');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.a).toBe('1');
      expect(r.value.b).toBe('中');
    }
  });

  it('splits a full url into parts', () => {
    const r = parseUrlParts('https://user:pw@example.com:8080/a/b?q=%E4%B8%AD&tag=1&tag=2#top');
    if (!r.ok) throw new Error(r.error);
    expect(r.value.protocol).toBe('https');
    expect(r.value.username).toBe('user');
    expect(r.value.password).toBe('pw');
    expect(r.value.host).toBe('example.com');
    expect(r.value.port).toBe('8080');
    expect(r.value.pathname).toBe('/a/b');
    expect(r.value.params).toEqual([
      { key: 'q', value: '中' },
      { key: 'tag', value: '1' },
      { key: 'tag', value: '2' },
    ]);
    expect(r.value.hash).toBe('top');
  });

  it('adds https when the scheme is missing', () => {
    const r = parseUrlParts('example.com/x?a=1');
    if (!r.ok) throw new Error(r.error);
    expect(r.value.protocol).toBe('https');
    expect(r.value.host).toBe('example.com');
    expect(r.value.pathname).toBe('/x');
  });

  it('rejects input that cannot be parsed', () => {
    expect(parseUrlParts('').ok).toBe(false);
    expect(parseUrlParts('http://').ok).toBe(false);
  });

  it('rebuilds a url from parts', () => {
    const url = buildUrlParts({
      protocol: 'https',
      username: '',
      password: '',
      host: 'example.com',
      port: '8443',
      pathname: 'path',
      params: [
        { key: 'q', value: '中文' },
        { key: 'empty', value: '' },
        { key: '', value: '' },
      ],
      hash: 'sec',
    });
    expect(url).toBe(
      'https://example.com:8443/path?q=%E4%B8%AD%E6%96%87&empty=#sec',
    );
  });

  it('round-trips through parse and build', () => {
    const source = 'https://example.com/a/b?x=1&y=%E4%B8%AD#frag';
    const first = parseUrlParts(source);
    if (!first.ok) throw new Error(first.error);
    const rebuilt = buildUrlParts(first.value);
    const second = parseUrlParts(rebuilt);
    if (!second.ok) throw new Error(second.error);
    expect(second.value).toEqual(first.value);
  });
});
