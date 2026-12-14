import { Badge, Button, cn } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Folder,
  Info,
  CalendarClock,
  MailCheck,
  Contact,
  UsersRound,
  LayoutDashboard,
  Menu,
  PenSquare,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { AuthBanner } from '../components/AuthBanner';
import { startAutoBackup } from '../lib/auto-backup';
import { Avatar } from '../components/Avatar';
import { SyncStatusBar } from '../components/SyncStatusBar';
import { NewFolderButton } from '../components/NewFolderButton';
import { db } from '../lib/db';
import { MAILBOXES } from '../lib/mailboxes';
import { useProfile } from '../lib/profile';

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
    isActive
      ? 'bg-primary/10 font-semibold text-primary'
      : 'text-foreground/80 hover:bg-accent hover:text-accent-foreground',
  );

function useUnreadInbox(): number {
  return useLiveQuery(
    () =>
      db.messages
        .where('roles')
        .equals('inbox')
        .filter((m) => m.unread)
        .count(),
    [],
    0,
  );
}

function Sidebar({ onNavigate }: { onNavigate: () => void }) {
  const profile = useProfile();
  const unread = useUnreadInbox();
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], []);
  const scheduledCount = useLiveQuery(() => db.scheduled.count(), [], 0);
  const customFolders = useLiveQuery(
    async () =>
      (await db.folders.where('role').equals('custom').toArray()).sort((a, b) =>
        a.name.localeCompare(b.name, 'pt-BR'),
      ),
    [],
    [],
  );

  return (
    <nav aria-label="Menu principal" className="flex h-full flex-col gap-1 overflow-y-auto p-3">
      <Link
        to="/configuracoes#perfil"
        onClick={onNavigate}
        className="mb-3 flex items-center gap-3 rounded-xl p-2 hover:bg-accent"
        title="Editar perfil"
      >
        <Avatar profile={profile} size={40} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{profile.name || 'MARANDU MAIL'}</p>
          <p className="truncate text-xs text-muted-foreground">
            {profile.subtitle || 'Seu e-mail. Suas contas.'}
          </p>
        </div>
      </Link>

      <Button asChild size="lg" className="mb-3 w-full justify-start gap-2 font-semibold shadow-md">
        <Link to="/escrever" onClick={onNavigate}>
          <PenSquare className="size-5" aria-hidden /> Escrever
        </Link>
      </Button>

      <NavLink to="/painel" className={navClass} onClick={onNavigate}>
        <LayoutDashboard className="size-4" aria-hidden /> Painel
      </NavLink>
      <NavLink to="/contatos" className={navClass} onClick={onNavigate}>
        <Contact className="size-4" aria-hidden /> Contatos
      </NavLink>
      <NavLink to="/grupos" className={navClass} onClick={onNavigate}>
        <UsersRound className="size-4" aria-hidden /> Grupos de contatos
      </NavLink>

      <p className="mt-4 mb-1 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Mensagens
      </p>
      {MAILBOXES.map((m) => (
        <NavLink key={m.slug} to={`/caixa/${m.slug}`} className={navClass} onClick={onNavigate}>
          <m.icon className="size-4" aria-hidden />
          <span className="flex-1 truncate">{m.label}</span>
          {m.role === 'inbox' && unread > 0 && <Badge>{unread}</Badge>}
        </NavLink>
      ))}
      <NavLink to="/programados" className={navClass} onClick={onNavigate}>
        <CalendarClock className="size-4" aria-hidden /> Programados
        {scheduledCount > 0 && (
          <span className="ml-auto rounded-full bg-primary/15 px-2 text-xs font-semibold text-primary">
            {scheduledCount}
          </span>
        )}
      </NavLink>
      <NavLink to="/leitura" className={navClass} onClick={onNavigate}>
        <MailCheck className="size-4" aria-hidden /> Relatório de leitura
      </NavLink>

      <p className="mt-4 mb-1 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Contas
      </p>
      {accounts.map((a) => {
        const own = customFolders.filter((f) => f.accountId === a.id);
        return (
          <div key={a.id}>
            <div className="flex flex-wrap items-center gap-x-3 px-3 py-1.5 text-sm">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: a.color }}
                aria-hidden
              />
              <span className="min-w-0 flex-1 truncate">{a.email}</span>
              <NewFolderButton account={a} />
            </div>
            {own.length > 0 && (
              <ul aria-label={`Pastas de ${a.email}`} className="ml-4 border-l border-border pl-1">
                {own.map((f) => (
                  <li key={f.key}>
                    <NavLink
                      to={`/pasta/${encodeURIComponent(a.id)}/${encodeURIComponent(f.id)}`}
                      className={navClass}
                      onClick={onNavigate}
                      title={f.name}
                    >
                      <Folder className="size-4" aria-hidden />
                      <span className="flex-1 truncate">{f.name}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
      <NavLink to="/contas" className={navClass} onClick={onNavigate}>
        <Users className="size-4" aria-hidden />{' '}
        {accounts.length ? 'Gerenciar contas' : 'Conectar conta'}
      </NavLink>

      <div className="mt-auto pt-4">
        <NavLink to="/configuracoes" className={navClass} onClick={onNavigate}>
          <Settings className="size-4" aria-hidden /> Configurações
        </NavLink>
        <NavLink to="/manual" className={navClass} onClick={onNavigate}>
          <BookOpen className="size-4" aria-hidden /> Manual
        </NavLink>
        <Link
          to="/configuracoes#sobre"
          className={navClass({ isActive: false })}
          onClick={onNavigate}
        >
          <Info className="size-4" aria-hidden /> Sobre
        </Link>
      </div>
    </nav>
  );
}

export function AppShell() {
  useEffect(() => startAutoBackup(), []);
  const [open, setOpen] = useState(false);
  const location = useLocation();

  // Rola só a área de conteúdo (nunca a janela inteira) até a seção indicada no endereço (#secao).
  // Tenta por até ~1 s porque algumas telas são carregadas sob demanda.
  useEffect(() => {
    const main = document.getElementById('conteudo');
    if (!main) return;
    if (!location.hash) {
      main.scrollTo({ top: 0 });
      return;
    }
    let tries = 0;
    let frame = 0;
    const go = () => {
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target && main.contains(target)) {
        const top =
          target.getBoundingClientRect().top -
          main.getBoundingClientRect().top +
          main.scrollTop -
          16;
        main.scrollTo({ top });
      } else if (tries++ < 60) {
        frame = requestAnimationFrame(go);
      }
    };
    go();
    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);

  return (
    <div className="relative flex h-dvh overflow-hidden">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-2">
        Pular para o conteúdo
      </a>
      <aside className="hidden w-64 shrink-0 border-r border-border bg-sidebar lg:block">
        <Sidebar onNavigate={() => {}} />
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            aria-label="Fechar menu"
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col border-r border-border bg-sidebar shadow-xl">
            <div className="flex shrink-0 justify-end p-2">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Fechar menu"
                onClick={() => setOpen(false)}
              >
                <X />
              </Button>
            </div>
            <div className="min-h-0 flex-1">
              <Sidebar onNavigate={() => setOpen(false)} />
            </div>
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Abrir menu"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </Button>
          <Link
            to="/caixa/entrada"
            className="hidden items-center gap-2 font-semibold tracking-tight sm:flex"
          >
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-7" />
            <span>MARANDU MAIL</span>
          </Link>
          <SyncStatusBar className="ml-auto w-full max-w-md" />
          <Button asChild size="icon" variant="ghost" className="shrink-0">
            <Link to="/configuracoes" aria-label="Abrir configurações" title="Configurações">
              <Settings className="size-5" aria-hidden />
            </Link>
          </Button>
        </header>
        <AuthBanner />
        <main id="conteudo" className="relative flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
