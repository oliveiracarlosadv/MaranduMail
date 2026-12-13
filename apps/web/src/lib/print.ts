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

/** Monta a página de impressão: cabeçalho da mensagem e o corpo. */
export function printableHtml(m: PrintableMessage): string {
  const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeStyle: 'short' }).format(
    m.date,
  );
  const rows: [string, string][] = [
    ['De', who([m.from])],
    ['Para', who(m.to)],
    ...(m.cc.length ? ([['Cc', who(m.cc)]] as [string, string][]) : []),
    ['Data', date],
    ...(m.attachments.length ? ([['Anexos', m.attachments.join(', ')]] as [string, string][]) : []),
  ];
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(m.subject || '(sem assunto)')}</title><style>
@page{${m.page === 'a4-paisagem' ? 'size:A4 landscape;' : m.page === 'a4-retrato' ? 'size:A4 portrait;' : ''}margin:18mm}
div[data-page-break]{page-break-after:always;break-after:page}
body{font-family:Arial,Helvetica,sans-serif;font-size:12pt;line-height:1.45;color:#000;margin:0}
h1{font-size:16pt;margin:0 0 8pt}
table.cab{border-collapse:collapse;margin-bottom:12pt;font-size:10.5pt}
table.cab th{text-align:left;padding:1pt 10pt 1pt 0;vertical-align:top;color:#444;font-weight:600}
hr{border:0;border-top:1px solid #999;margin:10pt 0 14pt}
img{max-width:100%;height:auto}pre{white-space:pre-wrap;font-family:inherit}
.marca{font-size:8pt;color:#777;margin-bottom:6pt}
</style></head><body>
<div class="marca">MARANDU MAIL</div>
<h1>${esc(m.subject || '(sem assunto)')}</h1>
<table class="cab">${rows.map(([k, v]) => `<tr><th>${k}:</th><td>${esc(v)}</td></tr>`).join('')}</table>
<hr>
${m.bodyHtml}
</body></html>`;
}

/** Abre a janela de impressão do sistema (dá para escolher a impressora ou "Salvar como PDF"). */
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
    w.focus();
    w.print();
    setTimeout(() => frame.remove(), 1000);
  };
  document.body.appendChild(frame);
}
