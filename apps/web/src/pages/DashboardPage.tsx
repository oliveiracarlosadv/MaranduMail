import { Badge, Card, cn } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  HardDriveDownload,
  Inbox,
  Palette,
  ShieldAlert,
  Sparkles,
  Star,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router';
import { SyncStatusBar } from '../components/SyncStatusBar';
import { db } from '../lib/db';
import { formatRelative } from '../lib/format';
import { useInstall } from '../lib/install';
import { useOnline } from '../lib/online';
import { useProfile } from '../lib/profile';
import { useSync } from '../lib/sync-context';

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

function StatCard({
  to,
  icon: Icon,
  label,
  value,
  hint,
  tone = 'default',
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  value: number | string;
  hint: string;
  tone?: 'default' | 'warning';
}) {
  return (
    <Link
      to={to}
      className="group rounded-xl border border-border bg-card p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span
          className={cn(
            'rounded-lg p-2',
            tone === 'warning'
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200'
              : 'bg-primary/10 text-primary',
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      <p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground group-hover:text-foreground">{hint}</p>
    </Link>
  );
}

function ActionCard({
  to,
  icon: Icon,
  title,
  text,
}: {
  to: string;
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <Link
      to={to}
      className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 transition hover:border-primary/40 hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span className="rounded-lg bg-primary/10 p-2 text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
    </Link>
  );
}

export function DashboardPage() {
  const profile = useProfile();
  const online = useOnline();
  const { lastRunAt, intervalMinutes } = useSync();
  const { state: installState } = useInstall();
  const stats = useLiveQuery(
    async () => {
      const [unread, starred, drafts, spam, accounts] = await Promise.all([
        db.messages
          .where('roles')
          .equals('inbox')
          .filter((m) => m.unread)
          .count(),
        db.messages.where('roles').equals('starred').count(),
        db.messages.where('roles').equals('drafts').count(),
        db.messages.where('roles').equals('spam').count(),
        db.accounts.toArray(),
      ]);
      return { unread, starred, drafts, spam, accounts };
    },
    [],
    { unread: 0, starred: 0, drafts: 0, spam: 0, accounts: [] },
  );
  const problems = stats.accounts.filter(
    (a) => a.status === 'error' || a.status === 'auth_required',
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {greeting()}
          {profile.name ? `, ${profile.name.split(' ')[0]}` : ''}!
        </h1>
        <p className="text-sm text-muted-foreground">Resumo das suas contas e da sincronização.</p>
      </div>

      <Card className="p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">Sincronização</h2>
          <Badge variant={online ? 'secondary' : 'warning'}>
            {online ? 'Conectado' : 'Sem conexão'}
          </Badge>
          <span className="text-xs text-muted-foreground">
            Verifica novos e-mails a cada {intervalMinutes} min
            {lastRunAt ? ` · última verificação ${formatRelative(lastRunAt)}` : ''}
          </span>
          <Link
            to="/configuracoes#sincronizacao"
            className="ml-auto text-xs text-primary hover:underline"
          >
            Alterar intervalo
          </Link>
        </div>
        <SyncStatusBar />
      </Card>

      <section
        aria-label="Indicadores"
        className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5"
      >
        <StatCard
          to="/caixa/entrada"
          icon={Inbox}
          label="Não lidas"
          value={stats.unread}
          hint="Abrir caixa de entrada"
        />
        <StatCard
          to="/caixa/favoritos"
          icon={Star}
          label="Favoritos"
          value={stats.starred}
          hint="Ver favoritos"
        />
        <StatCard
          to="/caixa/rascunhos"
          icon={FileText}
          label="Rascunhos"
          value={stats.drafts}
          hint="Ver rascunhos"
        />
        <StatCard
          to="/caixa/spam"
          icon={ShieldAlert}
          label="Spam"
          value={stats.spam}
          hint="Revisar spam"
        />
        <StatCard
          to="/contas"
          icon={problems.length ? AlertTriangle : Users}
          tone={problems.length ? 'warning' : 'default'}
          label="Contas"
          value={stats.accounts.length}
          hint={problems.length ? `${problems.length} precisa(m) de atenção` : 'Gerenciar contas'}
        />
      </section>

      <section aria-labelledby="contas-titulo">
        <h2 id="contas-titulo" className="mb-2 font-semibold">
          Contas conectadas
        </h2>
        {stats.accounts.length === 0 ? (
          <Link
            to="/contas"
            className="block rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground hover:border-primary/40 hover:text-foreground"
          >
            Nenhuma conta conectada ainda. Clique para ver as opções de conexão.
          </Link>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {stats.accounts.map((a) => (
              <li key={a.id}>
                <Link
                  to="/contas"
                  className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 hover:border-primary/40"
                >
                  <span
                    className="size-3 rounded-full"
                    style={{ backgroundColor: a.color }}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate text-sm">{a.email}</span>
                  {a.status === 'ok' ? (
                    <CheckCircle2 className="size-4 text-primary" aria-label="Sincronizada" />
                  ) : (
                    <AlertTriangle
                      className="size-4 text-amber-600"
                      aria-label={a.lastError ?? 'Com problema'}
                    />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="atalhos-titulo">
        <h2 id="atalhos-titulo" className="mb-2 font-semibold">
          Atalhos
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <ActionCard
            to="/configuracoes#perfil"
            icon={UserRound}
            title="Perfil"
            text="Nome, foto ou ícone"
          />
          <ActionCard
            to="/configuracoes#aparencia"
            icon={Palette}
            title="Aparência"
            text="Tema claro, escuro ou do sistema"
          />
          <ActionCard
            to="/configuracoes#ia"
            icon={Sparkles}
            title="IA de escrita"
            text="Revisão com IA gratuita e local"
          />
          <ActionCard
            to="/configuracoes#backup"
            icon={HardDriveDownload}
            title="Backup"
            text="Pasta de backups e documentos"
          />
          {installState !== 'installed' && (
            <ActionCard
              to="/configuracoes#instalar"
              icon={Download}
              title="Instalar o app"
              text="Abrir como aplicativo, até sem internet"
            />
          )}
          <ActionCard to="/manual" icon={BookOpen} title="Manual" text="Como usar o MARANDU MAIL" />
        </div>
      </section>
    </div>
  );
}
