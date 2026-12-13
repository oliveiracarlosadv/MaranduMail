import { lazy, Suspense, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './layout/AppShell';
import { OnboardingContext } from './lib/onboarding';
import { useLoadedSettings, useSettings } from './lib/settings';
import { SyncProvider } from './lib/sync-context';
import { useApplyTheme } from './lib/theme';
import { MailboxPage } from './pages/MailboxPage';
import { NotFoundPage } from './pages/NotFoundPage';

// Telas menos usadas são carregadas sob demanda (todas ficam disponíveis offline pelo Service Worker).
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const AccountsPage = lazy(() =>
  import('./pages/AccountsPage').then((m) => ({ default: m.AccountsPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const WhatsNew = lazy(() => import('./components/WhatsNew').then((m) => ({ default: m.WhatsNew })));
const Onboarding = lazy(() =>
  import('./components/Onboarding').then((m) => ({ default: m.Onboarding })),
);
const ManualPage = lazy(() =>
  import('./pages/ManualPage').then((m) => ({ default: m.ManualPage })),
);
const MessagePage = lazy(() =>
  import('./pages/MessagePage').then((m) => ({ default: m.MessagePage })),
);
const GroupsPage = lazy(() =>
  import('./pages/GroupsPage').then((m) => ({ default: m.GroupsPage })),
);
const ContactsPage = lazy(() =>
  import('./pages/ContactsPage').then((m) => ({ default: m.ContactsPage })),
);
const ReadReportPage = lazy(() => import('./pages/ReadReportPage'));
const ScheduledPage = lazy(() =>
  import('./pages/ScheduledPage').then((m) => ({ default: m.ScheduledPage })),
);
const ComposePage = lazy(() =>
  import('./pages/ComposePage').then((m) => ({ default: m.ComposePage })),
);

function Loading() {
  return (
    <p role="status" className="p-6 text-sm text-muted-foreground">
      Carregando…
    </p>
  );
}

export function App() {
  const location = useLocation();
  const settings = useSettings();
  const loaded = useLoadedSettings();
  const [replay, setReplay] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  useApplyTheme(settings.theme);
  // Apresentação na primeira abertura (ou quando pedida em Configurações → Sobre).
  const showOnboarding =
    replay || (!dismissed && loaded !== undefined && loaded.onboardingCompletedAt === 0);
  // Depois de uma atualização, mostra uma vez a tela de novidades.
  const showWhatsNew =
    !showOnboarding &&
    loaded !== undefined &&
    loaded.onboardingCompletedAt > 0 &&
    loaded.lastSeenVersion !== __APP_VERSION__;
  return (
    <OnboardingContext.Provider value={() => setReplay(true)}>
      <SyncProvider>
        <ErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route element={<AppShell />}>
                {/* O app sempre abre na caixa de entrada. */}
                <Route index element={<Navigate to="caixa/entrada" replace />} />
                <Route path="caixa/:pasta" element={<MailboxPage />} />
                <Route path="pasta/:conta/:pastaId" element={<MailboxPage />} />
                <Route path="mensagem/:key" element={<MessagePage />} />
                <Route path="escrever" element={<ComposePage />} />
                <Route path="contatos" element={<ContactsPage />} />
                <Route path="grupos" element={<GroupsPage />} />
                <Route path="programados" element={<ScheduledPage />} />
                <Route path="leitura" element={<ReadReportPage />} />
                <Route path="painel" element={<DashboardPage />} />
                <Route path="contas" element={<AccountsPage />} />
                <Route path="configuracoes" element={<SettingsPage />} />
                <Route path="manual" element={<ManualPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
            {showWhatsNew && <WhatsNew lastSeenVersion={loaded.lastSeenVersion} />}
            {showOnboarding && (
              <Onboarding
                onClose={() => {
                  setReplay(false);
                  setDismissed(true);
                }}
              />
            )}
          </Suspense>
        </ErrorBoundary>
      </SyncProvider>
    </OnboardingContext.Provider>
  );
}
