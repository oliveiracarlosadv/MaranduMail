import type { EmailAddress } from '@marandu/email-core';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const who = (list: EmailAddress[]) =>
  list.map((a) => (a.name ? `${a.name} <${a.address}>` : a.address)).join(', ');

export interface PrintableMessage {
  subject: string;
  from: EmailAddress;
  to: EmailAddress[];
  cc: EmailAddress[];
  date: number;
  attachments: string[];
  /** HTML já sanitizado (sem scripts). */
  bodyHtml: string;
  /** Papel: A4 retrato ou paisagem (padrão: o da impressora). */
  page?: 'livre' | 'a4-retrato' | 'a4-paisagem';
}

/** "13/12/2026, domingo" (data de envio no formato pedido). */
export function printDate(ms: number): string {
  const d = new Date(ms);
  const dia = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
  const semana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(d);
  const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(d);
  return `${dia}, ${semana}, às ${hora}`;
}

/** Monta a página de impressão: cabeçalho (remetente, destinatário, data, assunto) e o corpo. */
export function printableHtml(m: PrintableMessage): string {
  const rows: [string, string][] = [
    ['REMETENTE', who([m.from])],
    ['DESTINATÁRIO', who(m.to) || '—'],
    ...(m.cc.length ? ([['CÓPIA', who(m.cc)]] as [string, string][]) : []),
    ['DATA DE ENVIO', printDate(m.date)],
    ['ASSUNTO', m.subject || '(sem assunto)'],
    ...(m.attachments.length ? ([['ANEXOS', m.attachments.join(', ')]] as [string, string][]) : []),
  ];
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(m.subject || '(sem assunto)')}</title><style>
@page{${m.page === 'a4-paisagem' ? 'size:A4 landscape;' : m.page === 'a4-retrato' ? 'size:A4 portrait;' : ''}margin:18mm}
div[data-page-break]{page-break-after:always;break-after:page}
body{font-family:Arial,Helvetica,sans-serif;font-size:12pt;line-height:1.45;color:#000;margin:0}
h1{font-size:16pt;margin:0 0 8pt}
table.cab{border-collapse:collapse;margin-bottom:12pt;font-size:10.5pt}
table.cab th{text-align:left;padding:2pt 10pt 2pt 0;vertical-align:top;color:#222;font-weight:700;white-space:nowrap}table.cab td{padding:2pt 0}
hr.linha{border:0;border-top:4pt solid #3F8F29;margin:10pt 0 14pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}
img{max-width:100%;height:auto}pre{white-space:pre-wrap;font-family:inherit}
.marca{font-size:8pt;color:#777;margin-bottom:6pt}
</style></head><body>
<div class="marca">MARANDU MAIL</div>
<table class="cab">${rows.map(([k, v]) => `<tr><th>${k}:</th><td>${esc(v)}</td></tr>`).join('')}</table>
<hr class="linha">
${m.bodyHtml}
</body></html>`;
}

/** Abre a janela de impressão do sistema (dá para escolher a impressora ou "Salvar como PDF"). */
/** Assunto como nome de arquivo: sem caracteres proibidos no Windows/macOS, até 120 letras. */
export function printFileName(subject: string): string {
  const clean = subject
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\p{Cc}+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, 120)
    .trim();
  return clean || 'E-mail sem assunto';
}

export function printMessage(m: PrintableMessage): void {
  const frame = document.createElement('iframe');
  // Sem scripts no conteúdo; "allow-modals" só para a janela de impressão.
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  frame.srcdoc = printableHtml(m);
  frame.onload = () => {
    const w = frame.contentWindow;
    if (!w) return;
    // O nome sugerido ao salvar (ex.: PDF) vem do título da janela: usa o assunto.
    const original = document.title;
    document.title = printFileName(m.subject);
    const restore = () => {
      document.title = original;
    };
    w.addEventListener('afterprint', restore, { once: true });
    w.focus();
    w.print();
    setTimeout(() => {
      restore();
      frame.remove();
    }, 1000);
  };
  document.body.appendChild(frame);
}
