import { Button, cn } from '@marandu/ui';
import {
  BookOpen,
  CheckCircle2,
  Download,
  HardDrive,
  Inbox,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useInstall } from '../lib/install';
import { updateSettings } from '../lib/settings';
import { InstallInstructions } from './InstallInstructions';

function Feature({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <li className="flex gap-3 text-left">
      <span className="mt-0.5 h-fit rounded-lg bg-primary/10 p-2 text-primary">
        <Icon className="size-4" aria-hidden />
      </span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-sm text-muted-foreground">{text}</span>
      </span>
    </li>
  );
}

interface Step {
  title: string;
  body: ReactNode;
}

/**
 * Apresentação exibida na primeira vez que o app é aberto neste navegador.
 * Pode ser revista em Configurações → Sobre.
 */
export function Onboarding({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const navigate = useNavigate();
  const { state: installState, install } = useInstall();
  const [installMsg, setInstallMsg] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => headingRef.current?.focus(), [step]);

  const finish = async (goTo?: string) => {
    await updateSettings({ onboardingCompletedAt: Date.now(), lastSeenVersion: __APP_VERSION__ });
    onClose();
    if (goTo) void navigate(goTo);
  };

  const steps: Step[] = [
    {
      title: 'Bem-vindo ao MARANDU MAIL',
      body: (
        <>
          <img
            src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
            alt=""
            className="mx-auto size-24 rounded-3xl shadow-lg"
          />
          <p className="text-base">
            Seu e-mail. Suas contas. <strong>Uma única experiência.</strong>
          </p>
          <p className="text-sm text-muted-foreground">
            Um cliente de e-mail gratuito e de código aberto que reúne suas contas de e-mail (Gmail,
            Outlook, Yahoo, UOL, do seu domínio…) numa só caixa de entrada, com um editor de
            mensagens completo e IA que roda no seu computador.
          </p>
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">Objetivo:</strong> um e-mail moderno, organizado e
            respeitoso com a sua privacidade, sem propaganda, sem assinatura e sem servidor no meio.
          </p>
        </>
      ),
    },
    {
      title: 'Como funciona',
      body: (
        <ul className="space-y-3">
          <Feature
            icon={Inbox}
            title="Todas as contas juntas"
            text="Conecte qualquer e-mail e veja tudo na caixa de entrada unificada; cada conta tem sua cor."
          />
          <Feature
            icon={RefreshCw}
            title="Verificação a cada 3 minutos"
            text="Com o app aberto, a barra do topo mostra a contagem até a próxima verificação. “Sincronizar agora” verifica na hora."
          />
          <Feature
            icon={HardDrive}
            title="Seus dados ficam com você"
            text="Não existe servidor do MARANDU MAIL. Tudo fica neste navegador e as mensagens continuam guardadas no seu provedor."
          />
          <Feature
            icon={ShieldCheck}
            title="Login oficial e seguro"
            text="A entrada é feita na página do Google ou da Microsoft. O app nunca vê sua senha; imagens rastreadoras são bloqueadas."
          />
        </ul>
      ),
    },
    {
      title: 'Configurações e manual',
      body: (
        <ul className="space-y-3">
          <Feature
            icon={Settings}
            title="Configurações"
            text="Perfil com foto ou ícone, tema claro ou escuro, intervalo de sincronização, notificações, backup e pasta de documentos."
          />
          <Feature
            icon={Sparkles}
            title="IA gratuita e local"
            text="Ative a IA embutida do Chrome ou o Ollama para revisar textos sem enviá-los para a internet."
          />
          <Feature
            icon={BookOpen}
            title="Manual"
            text="Passo a passo de cada recurso, sempre no menu lateral. Também é possível rever esta apresentação depois."
          />
        </ul>
      ),
    },
    {
      title: 'Instale o app',
      body: (
        <>
          <p className="text-sm text-muted-foreground">
            Instalado, o MARANDU MAIL abre em janela própria, tem ícone na área de trabalho ou na
            tela inicial e funciona mesmo sem internet.
          </p>
          {installState === 'installed' && (
            <p className="flex items-center justify-center gap-2 text-sm font-medium text-primary">
              <CheckCircle2 className="size-4" aria-hidden /> O app já está instalado.
            </p>
          )}
          {installState === 'available' && (
            <Button
              size="lg"
              onClick={() =>
                void install().then((ok) =>
                  setInstallMsg(
                    ok
                      ? 'Instalado!'
                      : 'Instalação cancelada. Você pode instalar depois em Configurações.',
                  ),
                )
              }
            >
              <Download aria-hidden /> Instalar MARANDU MAIL
            </Button>
          )}
          {installState === 'manual' && <InstallInstructions />}
          {installMsg && (
            <p role="status" className="text-sm">
              {installMsg}
            </p>
          )}
        </>
      ),
    },
  ];

  const current = steps[step]!;
  const last = step === steps.length - 1;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="boas-vindas-titulo"
    >
      <div className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-center sm:p-8">
          <h2
            id="boas-vindas-titulo"
            ref={headingRef}
            tabIndex={-1}
            className="text-xl font-semibold tracking-tight outline-none"
          >
            {current.title}
          </h2>
          {current.body}
        </div>
        <div className="flex items-center gap-2 border-t border-border p-4">
          <div className="flex gap-1.5" aria-label={`Passo ${step + 1} de ${steps.length}`}>
            {steps.map((s, i) => (
              <button
                key={s.title}
                type="button"
                aria-label={`Ir para o passo ${i + 1}: ${s.title}`}
                aria-current={i === step ? 'step' : undefined}
                onClick={() => setStep(i)}
                className={cn(
                  'h-2 rounded-full transition-all',
                  i === step
                    ? 'w-6 bg-primary'
                    : 'w-2 bg-muted-foreground/30 hover:bg-muted-foreground/60',
                )}
              />
            ))}
          </div>
          <div className="ml-auto flex gap-2">
            {!last && (
              <Button variant="ghost" size="sm" onClick={() => void finish()}>
                Pular apresentação
              </Button>
            )}
            {step > 0 && (
              <Button variant="outline" size="sm" onClick={() => setStep(step - 1)}>
                Voltar
              </Button>
            )}
            {last ? (
              <>
                <Button variant="outline" size="sm" onClick={() => void finish('/manual')}>
                  Abrir o manual
                </Button>
                <Button size="sm" onClick={() => void finish()}>
                  Começar
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={() => setStep(step + 1)}>
                Próximo
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
