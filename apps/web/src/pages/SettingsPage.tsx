import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Switch,
  cn,
} from '@marandu/ui';
import { MAX_SYNC_INTERVAL_MINUTES, MIN_SYNC_INTERVAL_MINUTES } from '@marandu/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { AVATAR_COLORS, AVATAR_ICONS, Avatar } from '../components/Avatar';
import { InstallInstructions } from '../components/InstallInstructions';
import {
  browserAiAvailability,
  browserAiReview,
  ollamaListModels,
  ollamaReview,
  type BrowserAiAvailability,
} from '../lib/ai';
import { backupFileName, createBackup, restoreBackup } from '../lib/backup';
import {
  db,
  type AiProvider,
  type AvatarType,
  type Density,
  type ThemePreference,
} from '../lib/db';
import { runAutoBackup, AUTO_BACKUPS_KEPT, type AutoBackupResult } from '../lib/auto-backup';
import {
  chooseFolder,
  folderPickerSupported,
  forgetFolder,
  saveGeneratedFile,
  useFolder,
  type FolderKind,
} from '../lib/folders';
import { GoogleClientIdForm } from '../components/GoogleClientIdForm';
import { formatRelative } from '../lib/format';
import { useInstall } from '../lib/install';
import { useReplayOnboarding } from '../lib/onboarding';
import {
  notificationSupport,
  requestNotificationPermission,
  showNotification,
  type NotificationSupport,
} from '../lib/notifications';
import { removeProfilePhoto, resizePhoto, updateProfile, useProfile } from '../lib/profile';
import { updateSettings, useSettings } from '../lib/settings';
import { THEME_STORAGE_KEY } from '../lib/theme';

const SECTIONS = [
  ['perfil', 'Perfil'],
  ['aparencia', 'Aparência'],
  ['sincronizacao', 'Sincronização'],
  ['notificacoes', 'Notificações'],
  ['ia', 'IA de escrita'],
  ['contas', 'Contas do Google'],
  ['diretorios', 'Diretórios'],
  ['backup', 'Backup'],
  ['instalar', 'Instalar o app'],
  ['privacidade', 'Privacidade e dados'],
  ['sobre', 'Sobre'],
] as const;

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card id={id} className="scroll-mt-4">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex flex-wrap gap-1 rounded-lg bg-muted p-1"
    >
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn(
            'rounded-md px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
            value === v
              ? 'bg-background font-medium shadow-xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function Feedback({ message }: { message: { ok: boolean; text: string } | null }) {
  if (!message) return null;
  return (
    <p role="status" className={cn('text-sm', message.ok ? 'text-primary' : 'text-destructive')}>
      {message.text}
    </p>
  );
}

function ProfileSection() {
  const profile = useProfile();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const photo = await resizePhoto(file);
      await updateProfile({ photo, avatarType: 'photo' });
      setMsg({ ok: true, text: 'Foto salva.' });
    } catch (e) {
      setMsg({
        ok: false,
        text: e instanceof Error ? e.message : 'Não foi possível salvar a foto.',
      });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <Section
      id="perfil"
      title="Perfil"
      description="Como você aparece no app. Fica só neste navegador."
    >
      <div className="flex flex-wrap items-center gap-4">
        <Avatar profile={profile} size={72} />
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="perfil-nome">Nome</Label>
            <Input
              id="perfil-nome"
              key={`n-${profile.name}`}
              defaultValue={profile.name}
              maxLength={80}
              onBlur={(e) => void updateProfile({ name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="perfil-sub">Descrição (opcional)</Label>
            <Input
              id="perfil-sub"
              key={`s-${profile.subtitle}`}
              defaultValue={profile.subtitle}
              maxLength={120}
              placeholder="Ex.: Advogada · Escritório Silva"
              onBlur={(e) => void updateProfile({ subtitle: e.target.value })}
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Imagem do perfil</Label>
        <Segmented<AvatarType>
          label="Tipo de imagem do perfil"
          value={profile.avatarType}
          onChange={(avatarType) => {
            if (avatarType === 'photo' && !profile.photo) fileRef.current?.click();
            else void updateProfile({ avatarType });
          }}
          options={[
            ['initials', 'Iniciais'],
            ['icon', 'Ícone'],
            ['photo', 'Foto'],
          ]}
        />
      </div>

      {profile.avatarType === 'icon' && (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Ícone">
          {Object.entries(AVATAR_ICONS).map(([key, { icon: Icon, label }]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={profile.iconName === key}
              aria-label={label}
              title={label}
              onClick={() => void updateProfile({ iconName: key })}
              className={cn(
                'rounded-lg border p-2.5 hover:bg-accent',
                profile.iconName === key
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border',
              )}
            >
              <Icon className="size-5" />
            </button>
          ))}
        </div>
      )}

      {profile.avatarType !== 'photo' && (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor">
          {AVATAR_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={profile.avatarColor === c}
              aria-label={`Cor ${c}`}
              onClick={() => void updateProfile({ avatarColor: c })}
              className={cn(
                'size-8 rounded-full ring-offset-2 ring-offset-background',
                profile.avatarColor === c && 'ring-2 ring-ring',
              )}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          id="perfil-foto"
          onChange={(e) => void onPhoto(e.target.files?.[0])}
        />
        <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
          {profile.photo ? 'Trocar foto' : 'Enviar foto'}
        </Button>
        {profile.photo && (
          <Button variant="ghost" size="sm" onClick={() => void removeProfilePhoto()}>
            Remover foto
          </Button>
        )}
      </div>
      <Feedback message={msg} />
    </Section>
  );
}

function AppearanceSection() {
  const s = useSettings();
  return (
    <Section
      id="aparencia"
      title="Aparência"
      description="Tema e espaçamento da lista de mensagens."
    >
      <div className="space-y-2">
        <Label>Tema</Label>
        <Segmented<ThemePreference>
          label="Tema"
          value={s.theme}
          onChange={(theme) => void updateSettings({ theme })}
          options={[
            ['system', 'Igual ao sistema'],
            ['light', 'Claro'],
            ['dark', 'Escuro'],
          ]}
        />
      </div>
      <div className="space-y-2">
        <Label>Densidade da lista</Label>
        <Segmented<Density>
          label="Densidade"
          value={s.density}
          onChange={(density) => void updateSettings({ density })}
          options={[
            ['comfortable', 'Confortável'],
            ['compact', 'Compacta'],
          ]}
        />
      </div>
    </Section>
  );
}

const INTERVALS = [1, 2, 3, 5, 10, 15, 30, 60].filter(
  (n) => n >= MIN_SYNC_INTERVAL_MINUTES && n <= MAX_SYNC_INTERVAL_MINUTES,
);

function SyncSection() {
  const s = useSettings();
  return (
    <Section
      id="sincronizacao"
      title="Sincronização"
      description="De quanto em quanto tempo o app verifica se chegaram e-mails novos."
    >
      <div className="space-y-2">
        <Label htmlFor="intervalo">Verificar novos e-mails a cada</Label>
        <select
          id="intervalo"
          value={s.syncIntervalMinutes}
          onChange={(e) => void updateSettings({ syncIntervalMinutes: Number(e.target.value) })}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          {INTERVALS.map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? 'minuto' : 'minutos'}
              {n === 3 ? ' (padrão)' : ''}
            </option>
          ))}
        </select>
      </div>
      <p className="text-xs text-muted-foreground">
        A verificação acontece enquanto o MARANDU MAIL está aberto (numa aba ou instalado). Com o
        app fechado, o navegador não permite verificar e-mails. Ao reabrir, a sincronização é feita
        na hora.
      </p>
    </Section>
  );
}

function NotificationsSection() {
  const s = useSettings();
  const [perm, setPerm] = useState<NotificationSupport>(() => notificationSupport());
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const toggle = async (on: boolean) => {
    if (on && perm !== 'granted') {
      const p = await requestNotificationPermission();
      setPerm(p);
      if (p !== 'granted') {
        setMsg({
          ok: false,
          text: 'O navegador não autorizou as notificações. Libere nas configurações do site.',
        });
        return;
      }
    }
    await updateSettings({ notificationsEnabled: on });
    setMsg(null);
  };

  return (
    <Section
      id="notificacoes"
      title="Notificações"
      description="Aviso na tela quando chega e-mail novo e o app está em segundo plano."
    >
      {perm === 'unsupported' ? (
        <p className="text-sm text-muted-foreground">Este navegador não oferece notificações.</p>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <Switch
              id="notif"
              checked={s.notificationsEnabled && perm === 'granted'}
              onCheckedChange={(v) => void toggle(v)}
            />
            <Label htmlFor="notif">Avisar sobre novos e-mails</Label>
            {perm === 'denied' && <Badge variant="warning">Bloqueadas no navegador</Badge>}
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={perm !== 'granted'}
            onClick={async () => {
              const shown = await showNotification(
                'MARANDU MAIL',
                'As notificações estão funcionando.',
              );
              setMsg(
                shown
                  ? { ok: true, text: 'Notificação de teste enviada.' }
                  : { ok: false, text: 'Não foi possível mostrar a notificação.' },
              );
            }}
          >
            Testar notificação
          </Button>
        </>
      )}
      <Feedback message={msg} />
    </Section>
  );
}

const AVAILABILITY_TEXT: Record<BrowserAiAvailability, string> = {
  unsupported:
    'Este navegador não tem IA embutida. Use o Google Chrome para computador (versão recente) ou o Ollama.',
  unavailable:
    'A IA embutida existe, mas não está disponível neste computador (requisitos de hardware ou idioma).',
  downloadable: 'Disponível. O modelo (Gemini Nano) será baixado pelo Chrome no primeiro uso.',
  downloading: 'O Chrome está baixando o modelo. Tente de novo em alguns minutos.',
  available: 'Pronta para uso, direto no seu computador.',
};

function AiSection() {
  const s = useSettings();
  const [availability, setAvailability] = useState<BrowserAiAvailability | null>(null);
  const [urlDraft, setUrlDraft] = useState<string | null>(null);
  const url = urlDraft ?? s.ollamaUrl;
  const [models, setModels] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sample, setSample] = useState(
    'Prezado senhor, segue em anexo os documento solicitado para analise.',
  );
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (s.aiProvider === 'browser') void browserAiAvailability().then(setAvailability);
  }, [s.aiProvider]);

  const loadModels = async () => {
    setMsg(null);
    try {
      await updateSettings({ ollamaUrl: url });
      setUrlDraft(null);
      const list = await ollamaListModels(url.trim().replace(/\/+$/, ''));
      setModels(list);
      if (!list.length)
        setMsg({
          ok: false,
          text: 'O Ollama respondeu, mas nenhum modelo está instalado. Ex.: ollama pull llama3.2',
        });
      else {
        setMsg({ ok: true, text: `${list.length} modelo(s) encontrado(s).` });
        if (!list.includes(s.ollamaModel)) await updateSettings({ ollamaModel: list[0]! });
      }
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Falha ao consultar o Ollama.' });
    }
  };

  const test = async () => {
    setBusy(true);
    setResult('');
    setMsg(null);
    try {
      const out =
        s.aiProvider === 'browser'
          ? await browserAiReview(sample)
          : await ollamaReview(s.ollamaUrl, s.ollamaModel, sample);
      setResult(out);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'A revisão falhou.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section
      id="ia"
      title="IA de escrita"
      description="Revisão e ajuda na escrita com IA gratuita que roda no seu computador. Nenhum texto é enviado para a internet."
    >
      <Segmented<AiProvider>
        label="Assistente de IA"
        value={s.aiProvider}
        onChange={(aiProvider) => void updateSettings({ aiProvider })}
        options={[
          ['off', 'Desativada'],
          ['browser', 'IA do navegador (Chrome)'],
          ['ollama', 'Ollama no computador'],
        ]}
      />

      {s.aiProvider === 'browser' && (
        <p className="text-sm">
          <span className="font-medium">Situação: </span>
          {availability ? AVAILABILITY_TEXT[availability] : 'Verificando…'}
        </p>
      )}

      {s.aiProvider === 'ollama' && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Instale o Ollama (ollama.com), baixe um modelo (ex.: <code>ollama pull llama3.2</code>)
            e libere este site iniciando o Ollama com{' '}
            <code>OLLAMA_ORIGINS={window.location.origin}</code>. Detalhes no{' '}
            <Link className="text-primary underline" to="/manual#ia">
              manual
            </Link>
            .
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-56 flex-1 space-y-1.5">
              <Label htmlFor="ollama-url">Endereço do Ollama</Label>
              <Input id="ollama-url" value={url} onChange={(e) => setUrlDraft(e.target.value)} />
            </div>
            <Button variant="outline" onClick={() => void loadModels()}>
              Buscar modelos
            </Button>
          </div>
          {(models.length > 0 || s.ollamaModel) && (
            <div className="space-y-1.5">
              <Label htmlFor="ollama-model">Modelo</Label>
              <select
                id="ollama-model"
                value={s.ollamaModel}
                onChange={(e) => void updateSettings({ ollamaModel: e.target.value })}
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                {[...new Set([s.ollamaModel, ...models].filter(Boolean))].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {s.aiProvider !== 'off' && (
        <div className="space-y-2">
          <Label htmlFor="ia-teste">Texto para testar a revisão</Label>
          <textarea
            id="ia-teste"
            value={sample}
            onChange={(e) => setSample(e.target.value)}
            rows={3}
            className="w-full rounded-md border border-input bg-background p-3 text-sm"
          />
          <Button size="sm" onClick={() => void test()} disabled={busy || !sample.trim()}>
            {busy ? 'Revisando…' : 'Revisar texto de teste'}
          </Button>
          {result && (
            <p className="rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">{result}</p>
          )}
          <p className="text-xs text-muted-foreground">
            No editor de e-mails (Etapa 4) a IA escolhida aqui revisará e ajudará a escrever as
            mensagens.
          </p>
        </div>
      )}
      <Feedback message={msg} />
    </Section>
  );
}

function FolderRow({ kind, title, text }: { kind: FolderKind; title: string; text: string }) {
  const folder = useFolder(kind);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (fn: () => Promise<string>) =>
    fn().then(
      (t) => setMsg({ ok: true, text: t }),
      (e: unknown) =>
        setMsg({ ok: false, text: e instanceof Error ? e.message : 'A operação falhou.' }),
    );
  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">{text}</p>
          <p className="mt-1 text-sm">
            Pasta:{' '}
            <span className="font-medium">
              {folder ? folder.name : 'nenhuma escolhida (os arquivos vão para Downloads)'}
            </span>
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            void run(async () =>
              (await chooseFolder(kind)) ? 'Pasta escolhida.' : 'Nenhuma pasta escolhida.',
            )
          }
        >
          {folder ? 'Trocar pasta' : 'Escolher pasta'}
        </Button>
        {folder && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void run(async () => (await forgetFolder(kind), 'Pasta esquecida.'))}
          >
            Esquecer
          </Button>
        )}
      </div>
      <Feedback message={msg} />
    </div>
  );
}

function DirectoriesSection() {
  const supported = folderPickerSupported();
  return (
    <Section
      id="diretorios"
      title="Diretórios"
      description="Onde o app salva os arquivos no seu computador."
    >
      {supported ? (
        <div className="space-y-3">
          <FolderRow
            kind="arquivos"
            title="Arquivos"
            text="Anexos baixados dos e-mails e documentos gerados pelo app."
          />
          <FolderRow
            kind="backup"
            title="Backups"
            text="Backups manuais e automáticos das suas configurações."
          />
          <p className="text-xs text-muted-foreground">
            Dica: para o navegador não perguntar de novo, escolha “Permitir em todas as visitas”
            quando ele pedir acesso à pasta.
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Este navegador não deixa sites escolherem pastas. Os arquivos vão para a pasta de
          downloads e o backup automático não fica disponível. Para escolher pastas, use Chrome ou
          Edge no computador.
        </p>
      )}
    </Section>
  );
}

const AUTO_STATUS: Record<AutoBackupResult, string> = {
  done: 'Backup automático feito agora.',
  'not-due': 'Backup em dia.',
  off: 'Backup automático desligado.',
  'no-folder': 'Escolha a pasta de backups em Diretórios para o backup automático funcionar.',
  'needs-permission':
    'O navegador pediu para liberar a pasta de novo. Clique em "Fazer backup agora" e permita o acesso.',
};

function BackupSection() {
  const settings = useSettings();
  const backupFolder = useFolder('backup');
  const supported = folderPickerSupported();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [auto, setAuto] = useState<AutoBackupResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    void runAutoBackup()
      .then((r) => alive && setAuto(r))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [settings.autoBackup, backupFolder?.savedAt]);

  const run = async (fn: () => Promise<string>) => {
    try {
      setMsg({ ok: true, text: await fn() });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'A operação falhou.' });
    }
  };

  return (
    <Section
      id="backup"
      title="Backup"
      description="Cópia do perfil, das configurações e da lista de contas, para restaurar em outro aparelho."
    >
      {supported && (
        <div className="space-y-2">
          <Label>Backup automático</Label>
          <Segmented
            label="Frequência do backup automático"
            value={settings.autoBackup}
            options={[
              ['off', 'Desligado'],
              ['daily', 'Todo dia'],
              ['weekly', 'Toda semana'],
            ]}
            onChange={(v) => void updateSettings({ autoBackup: v })}
          />
          <p className="text-xs text-muted-foreground">
            Salvo na pasta de backups (Diretórios). Ficam os {AUTO_BACKUPS_KEPT} mais recentes.
            {settings.lastAutoBackupAt > 0 &&
              ` Último backup automático: ${formatRelative(settings.lastAutoBackupAt)}.`}
          </p>
          {auto && auto !== 'not-due' && auto !== 'off' && (
            <p
              className={cn(
                'text-sm',
                auto === 'done' ? 'text-primary' : 'text-amber-700 dark:text-amber-300',
              )}
            >
              {AUTO_STATUS[auto]}
            </p>
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        O backup não guarda senhas nem tokens (que nunca são gravados) nem as mensagens, que
        continuam no Gmail ou Outlook.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          onClick={() =>
            void run(async () => {
              const blob = new Blob([JSON.stringify(await createBackup(), null, 2)], {
                type: 'application/json',
              });
              const name = backupFileName();
              const r = await saveGeneratedFile(name, blob, 'backup');
              if (r?.where === 'folder') {
                await updateSettings({ lastAutoBackupAt: Date.now() });
                setAuto(null);
              }
              return r?.where === 'folder'
                ? `Backup "${name}" salvo na pasta ${r.folder}.`
                : `Backup "${name}" baixado.`;
            })
          }
        >
          Fazer backup agora
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          id="restaurar"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f)
              void run(
                async () => (
                  await restoreBackup(await f.text()),
                  'Backup restaurado. Entre novamente nas contas para voltar a sincronizar.'
                ),
              );
            e.target.value = '';
          }}
        />
        <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
          Restaurar backup
        </Button>
      </div>
      <Feedback message={msg} />
    </Section>
  );
}

function GoogleSection() {
  return (
    <Section
      id="contas"
      title="Contas do Google"
      description="ID do cliente OAuth usado para entrar com o Gmail. É público, não é senha."
    >
      <GoogleClientIdForm />
      <Button asChild variant="outline" size="sm">
        <Link to="/contas">Ir para Contas de e-mail</Link>
      </Button>
    </Section>
  );
}

function InstallSection() {
  const { state, install } = useInstall();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <Section
      id="instalar"
      title="Instalar o app"
      description="Instalado, o MARANDU MAIL abre em janela própria e funciona mesmo sem internet."
    >
      {state === 'installed' && (
        <Badge variant="secondary">O app já está instalado e aberto como aplicativo</Badge>
      )}
      {state === 'available' && (
        <Button
          onClick={() =>
            void install().then((ok) =>
              setMsg(
                ok
                  ? { ok: true, text: 'Instalado!' }
                  : { ok: false, text: 'Instalação cancelada.' },
              ),
            )
          }
        >
          Instalar MARANDU MAIL
        </Button>
      )}
      {state === 'manual' && <InstallInstructions />}
      <Feedback message={msg} />
    </Section>
  );
}

async function wipeLocalData() {
  if (
    !window.confirm(
      'Apagar TODOS os dados do MARANDU MAIL deste navegador (perfil, configurações, contas e mensagens guardadas)? Isso não pode ser desfeito. Faça um backup antes, se quiser.',
    )
  )
    return;
  db.close();
  await db.delete();
  const regs = (await navigator.serviceWorker?.getRegistrations()) ?? [];
  await Promise.all(regs.map((r) => r.unregister()));
  if ('caches' in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
  localStorage.removeItem(THEME_STORAGE_KEY);
  window.location.replace(import.meta.env.BASE_URL);
}

function PrivacySection() {
  return (
    <Section
      id="privacidade"
      title="Privacidade e dados"
      description="Onde ficam seus dados e como apagá-los."
    >
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li>Não existe servidor do MARANDU MAIL: tudo fica neste navegador (IndexedDB).</li>
        <li>
          O acesso às contas usa o login oficial do Google ou da Microsoft. Os tokens ficam só na
          memória e somem ao fechar o app.
        </li>
        <li>Imagens externas das mensagens são bloqueadas para evitar rastreamento.</li>
        <li>
          A IA de escrita roda no seu computador. Nenhum texto é enviado para serviços de IA na
          internet.
        </li>
      </ul>
      <Button variant="destructive" size="sm" onClick={() => void wipeLocalData()}>
        Apagar todos os dados deste navegador
      </Button>
    </Section>
  );
}

function AboutSection() {
  const replay = useReplayOnboarding();
  return (
    <Section id="sobre" title="Sobre" description="Seu e-mail. Suas contas. Uma única experiência.">
      <div className="flex items-center gap-4">
        <img
          src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
          alt=""
          className="size-16 rounded-2xl"
        />
        <div>
          <p className="text-lg font-semibold">MARANDU MAIL</p>
          <p className="text-sm text-muted-foreground">
            Versão {__APP_VERSION__} · software livre (licença MIT) · Lex Tecnologias
          </p>
        </div>
      </div>

      <div className="space-y-2 text-sm leading-relaxed">
        <h3 className="font-semibold">O aplicativo</h3>
        <p>
          O MARANDU MAIL é um cliente de e-mail que reúne contas diferentes numa só tela e roda
          direto no navegador, sem servidor próprio: perfil, configurações e mensagens sincronizadas
          ficam no seu aparelho. “Marandu”, em tupi, quer dizer notícia, mensagem: o nome é uma
          homenagem à origem amazônica do projeto.
        </p>
        <h3 className="pt-2 font-semibold">Objetivo</h3>
        <p>
          Oferecer de graça um e-mail moderno, organizado e respeitoso com a privacidade: caixa de
          entrada unificada, editor de mensagens com recursos de processador de texto e ajuda de IA
          que roda no seu próprio computador. Sem propaganda, sem assinatura e com código aberto
          para qualquer pessoa conferir.
        </p>
        <h3 className="pt-2 font-semibold">O criador</h3>
        <p>
          Criado por <strong>Carlos Alexandre Albuquerque Oliveira</strong>, advogado autônomo em
          Belém (PA), à frente do escritório Carlos A. A. Oliveira – Advogados, com atuação cível e
          trabalhista e especializações em Direito Penal, Criminologia e Direito do Trabalho. Antes
          da advocacia, foi servidor da Polícia Civil, onde trabalhou com gestão de unidades e
          cadeia de custódia de provas, experiência que trouxe o hábito de controlar processos com
          rigor.
        </p>
        <p>
          É fundador da <strong>Lex Tecnologias</strong>, lawtech que cria ferramentas gratuitas e
          abertas para advogados autônomos e pequenos escritórios, como o Lex Calendário e o Lex
          Messenger. Lema: <em>“Tecnologia de advogado para advogado.”</em>
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/manual">Abrir o manual</Link>
        </Button>
        <Button variant="outline" size="sm" onClick={replay}>
          Rever a apresentação
        </Button>
        <Button asChild variant="outline" size="sm">
          <a
            href="https://github.com/oliveiracarlosadv/MaranduMail"
            target="_blank"
            rel="noopener noreferrer"
          >
            Código-fonte no GitHub
          </a>
        </Button>
        <Button asChild variant="outline" size="sm">
          <a
            href="https://lattes.cnpq.br/4151018791454248"
            target="_blank"
            rel="noopener noreferrer"
          >
            Currículo Lattes do criador
          </a>
        </Button>
        <Button asChild variant="outline" size="sm">
          <a href="https://orcid.org/0000-0003-0680-4424" target="_blank" rel="noopener noreferrer">
            ORCID
          </a>
        </Button>
      </div>
    </Section>
  );
}

export function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <h1 className="text-xl font-semibold">Configurações</h1>
      <nav aria-label="Seções das configurações" className="flex flex-wrap gap-2">
        {SECTIONS.map(([id, label]) => (
          <Link
            key={id}
            to={`#${id}`}
            className="rounded-full border border-border px-3 py-1 text-xs hover:border-primary/40 hover:bg-accent"
          >
            {label}
          </Link>
        ))}
      </nav>
      <ProfileSection />
      <AppearanceSection />
      <SyncSection />
      <NotificationsSection />
      <AiSection />
      <GoogleSection />
      <DirectoriesSection />
      <BackupSection />
      <InstallSection />
      <PrivacySection />
      <AboutSection />
    </div>
  );
}
