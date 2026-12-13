// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { sanitizeIncomingHtml } from './sanitize-incoming';

describe('sanitizeIncomingHtml', () => {
  it('remove scripts e manipuladores de evento', () => {
    const { html } = sanitizeIncomingHtml(
      '<p onclick="alert(1)">Olá</p><script>alert(2)</script><img src=x onerror="alert(3)">',
    );
    expect(html).not.toMatch(/script|onclick|onerror|alert/i);
    expect(html).toContain('Olá');
  });

  it('remove formulários, iframes e SVG', () => {
    const { html } = sanitizeIncomingHtml(
      '<form action="https://mal.example"><input name=senha></form><iframe src="https://x"></iframe><svg><script>1</script></svg>ok',
    );
    expect(html).not.toMatch(/form|input|iframe|svg/i);
    expect(html).toContain('ok');
  });

  it('bloqueia imagens remotas por padrão e conta quantas foram bloqueadas', () => {
    const r = sanitizeIncomingHtml(
      '<img src="https://track.example/pixel.gif"><div style="background:url(https://t.example/a.png)">x</div>',
    );
    expect(r.html).not.toMatch(/ src="https:\/\/track/);
    expect(r.html).toContain('data-blocked-src="https://track.example/pixel.gif"');
    expect(r.html).not.toContain('url(https://t.example');
    expect(r.blockedRemoteImages).toBe(2);
  });

  it('permite imagens remotas https quando autorizado', () => {
    const r = sanitizeIncomingHtml('<img src="https://cdn.example/logo.png">', {
      allowRemoteImages: true,
    });
    expect(r.html).toContain('src="https://cdn.example/logo.png"');
    expect(r.blockedRemoteImages).toBe(0);
  });

  it('neutraliza links javascript: e abre links externos em nova aba', () => {
    const { html } = sanitizeIncomingHtml(
      '<a href="javascript:alert(1)">a</a><a href="https://site.example">b</a>',
    );
    expect(html).not.toContain('javascript:');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });

  it('resolve imagens embutidas (cid:) e descarta as não encontradas', () => {
    const { html } = sanitizeIncomingHtml('<img src="cid:logo@x"><img src="cid:outra">', {
      inlineImages: { 'logo@x': 'blob:http://localhost/123' },
    });
    expect(html).toContain('src="blob:http://localhost/123"');
    expect(html.match(/src=/g)?.length).toBe(1);
  });
});
