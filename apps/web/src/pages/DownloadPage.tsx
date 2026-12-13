import { Button } from '@marandu/ui';
import { Apple, HardDriveDownload, Monitor, Terminal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { backupFileName, createBackup } from '../lib/backup';
import { db } from '../lib/db';

const BASE = 'https://github.com/oliveiracarlosadv/MaranduMail/releases/latest';
const FILE = `${BASE}/download`;

const OPTIONS = [
  {
    icon: Monitor,
    label: 'Windows',
    file: 'MaranduMail-Instalador-Windows.exe',
    hint: 'Windows 10 e 11',
  },
  {
    icon: Apple,
    label: 'macOS (Apple M1/M2/M3/M4)',
    file: 'MaranduMail-Instalador-macOS-AppleSilicon.pkg',
    hint: 'Macs de 2020 em diante',
  },
  {
    icon: Apple,
    label: 'macOS (Intel)',
    file: 'MaranduMail-Instalador-macOS-Intel.pkg',
    hint: 'Macs mais antigos',
  },
  {
    icon: Terminal,
    label: 'Linux',
    file: 'MaranduMail-Instalador-Linux.deb',
    hint: 'Ubuntu, Debian e derivados',
  },
];

function guess(): number {
  const ua = navigator.userAgent;
  if (/Windows/i.test(ua)) return 0;
  if (/Mac/i.test(ua)) return 1;
  if (/Linux|X11/i.test(ua)) return 3;
  return -1;
}

/**
 * No navegador, o MARANDU MAIL não roda mais: ele é só app de computador.
 * Esta tela leva ao instalador e, se houver dados de versões antigas neste navegador,
 * oferece salvar um backup para restaurar no app.
 */
export function DownloadPage() {
  const [hasData, setHasData] = useState(false);
  const best = guess();
  useEffect(() => {
    void db.accounts
      .count()
      .then((n) => setHasData(n > 0))
      .catch(() => setHasData(false));
  }, []);
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center justify-center gap-6 p-6 text-center">
      <img
        src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
        alt=""
        className="size-20 rounded-2xl shadow-lg"
      />
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">MARANDU MAIL é um app de computador</h1>
        <p className="text-muted-foreground">
          Baixe o instalador para Windows, macOS ou Linux. Ele conecta qualquer e-mail (IMAP, POP3 e
          SMTP) e guarda a senha só no cofre criptografado do computador.
        </p>
      </div>
      <ul className="grid w-full gap-3 sm:grid-cols-2">
        {OPTIONS.map((o, i) => (
          <li key={o.file}>
            <Button
              asChild
              size="lg"
              variant={i === best ? 'default' : 'outline'}
              className="h-auto w-full flex-col gap-1 py-3"
            >
              <a href={`${FILE}/${o.file}`}>
                <span className="flex items-center gap-2 font-semibold">
                  <o.icon aria-hidden /> {o.label}
                </span>
                <span className="text-xs font-normal opacity-80">{o.hint}</span>
              </a>
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Outras opções (.zip, .tar.gz) e as notas da versão em{' '}
        <a className="text-primary underline" href={BASE}>
          Releases
        </a>
        . Os instaladores ainda não têm assinatura digital: no Windows, clique em “Mais informações
        → Executar assim mesmo”; no macOS, clique com o botão direito no arquivo e escolha “Abrir”.
      </p>
      {hasData && (
        <div className="w-full rounded-xl border border-border bg-card p-4 text-sm">
          <p className="mb-2">
            Você usou o MARANDU MAIL neste navegador. Salve um backup e restaure no app de
            computador (Configurações → Backup → Restaurar).
          </p>
          <Button
            variant="outline"
            onClick={() =>
              void createBackup().then((b) => {
                const url = URL.createObjectURL(
                  new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' }),
                );
                const a = document.createElement('a');
                a.href = url;
                a.download = backupFileName();
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 5000);
              })
            }
          >
            <HardDriveDownload /> Salvar backup deste navegador
          </Button>
        </div>
      )}
    </main>
  );
}
