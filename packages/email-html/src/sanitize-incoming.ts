import DOMPurify from 'dompurify';

export interface SanitizeIncomingOptions {
  /** Permite carregar imagens remotas (http/https). Padrão: false — bloqueadas para evitar rastreamento. */
  allowRemoteImages?: boolean;
  /** Mapa Content-ID → URL local (blob:/data:) das imagens embutidas na própria mensagem. */
  inlineImages?: Record<string, string>;
}

export interface SanitizeIncomingResult {
  html: string;
  /** Quantidade de imagens remotas bloqueadas (para exibir o aviso "Mostrar imagens"). */
  blockedRemoteImages: number;
}

const REMOTE = /^\s*(https?:)?\/\//i;
const SAFE_LINK = /^(https?:|mailto:|tel:|#)/i;

const FORBID_TAGS = [
  'script',
  'style',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'option',
  'meta',
  'link',
  'base',
  'svg',
  'math',
  'template',
  'audio',
  'video',
  'source',
  'track',
  'portal',
];

/** Remove url(...) remotos e construções perigosas de CSS em atributos style. */
function cleanStyle(style: string, allowRemote: boolean): { css: string; blocked: boolean } {
  let blocked = false;
  let css = style.replace(/expression\s*\(|behavior\s*:|-moz-binding|javascript:/gi, '');
  css = css.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (m, _q: string, url: string) => {
    if (/^data:image\//i.test(url)) return m;
    if (allowRemote && /^https:\/\//i.test(url)) return m;
    blocked = true;
    return 'none';
  });
  css = css.replace(/position\s*:\s*(fixed|sticky)/gi, 'position: static');
  return { css, blocked };
}

/**
 * Sanitiza o HTML de uma mensagem recebida antes da exibição.
 * - remove scripts, formulários, iframes, SVG e manipuladores de evento;
 * - bloqueia imagens remotas por padrão (rastreadores);
 * - força links externos a abrir em nova aba sem referrer.
 * O resultado deve ainda ser exibido num iframe com sandbox (defesa em profundidade).
 */
export function sanitizeIncomingHtml(
  html: string,
  options: SanitizeIncomingOptions = {},
): SanitizeIncomingResult {
  const allowRemote = options.allowRemoteImages ?? false;
  const inline = options.inlineImages ?? {};
  let blockedRemoteImages = 0;

  const purifier = DOMPurify();
  purifier.addHook('afterSanitizeAttributes', (node) => {
    const el = node as Element;
    if (el.tagName === 'A') {
      const href = el.getAttribute('href') ?? '';
      if (href && !SAFE_LINK.test(href.trim())) el.removeAttribute('href');
      if (href && !href.startsWith('#')) {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer nofollow');
      }
    }
    if (el.tagName === 'IMG') {
      const src = el.getAttribute('src') ?? '';
      el.removeAttribute('srcset');
      if (/^cid:/i.test(src)) {
        const local = inline[src.slice(4).replace(/^<|>$/g, '')];
        if (local) el.setAttribute('src', local);
        else el.removeAttribute('src');
      } else if (REMOTE.test(src)) {
        if (!allowRemote || !/^https:/i.test(src.trim())) {
          blockedRemoteImages += 1;
          el.setAttribute('data-blocked-src', src);
          el.removeAttribute('src');
        }
      } else if (src && !/^data:image\/(png|gif|jpe?g|webp);/i.test(src) && !/^blob:/i.test(src)) {
        el.removeAttribute('src');
      }
    }
    if (el.hasAttribute('background')) {
      blockedRemoteImages += 1;
      el.removeAttribute('background');
    }
    const style = el.getAttribute('style');
    if (style) {
      const { css, blocked } = cleanStyle(style, allowRemote);
      if (blocked) blockedRemoteImages += 1;
      el.setAttribute('style', css);
    }
  });

  const out = purifier.sanitize(html, {
    FORBID_TAGS,
    FORBID_ATTR: ['srcset', 'ping', 'formaction', 'action'],
    ALLOW_DATA_ATTR: false,
    ADD_ATTR: ['target', 'data-blocked-src'],
    WHOLE_DOCUMENT: false,
  });
  purifier.removeAllHooks();
  return { html: out, blockedRemoteImages };
}
