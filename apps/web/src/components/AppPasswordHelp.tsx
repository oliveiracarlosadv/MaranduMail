import { BookOpen, ExternalLink, KeyRound } from 'lucide-react';
import { Link } from 'react-router';

interface Guide {
  provider: string;
  url: string;
  steps: string[];
}

const GOOGLE: Guide = {
  provider: 'Google (Gmail)',
  url: 'https://myaccount.google.com/apppasswords',
  steps: [
    'Clique no botão abaixo e entre na sua Conta do Google.',
    'Se pedir, ative antes a "Verificação em duas etapas" (Segurança → Verificação em duas etapas).',
    'Em "Senhas de app", dê um nome (ex.: MARANDU MAIL) e clique em Criar.',
    'Copie a senha de 16 letras que aparecer e cole no campo Senha aqui (os espaços não importam).',
  ],
};

const GUIDES: Record<string, Guide> = {
  'gmail.com': GOOGLE,
  'googlemail.com': GOOGLE,
  'yahoo.com': {
    provider: 'Yahoo',
    url: 'https://login.yahoo.com/account/security',
    steps: [
      'Clique no botão abaixo e entre na sua conta do Yahoo.',
      'Em Segurança da conta, clique em "Gerar senha de app" (ou "Gerenciar senhas de app").',
      'Dê um nome (ex.: MARANDU MAIL), gere a senha e cole no campo Senha aqui.',
    ],
  },
  'icloud.com': {
    provider: 'iCloud',
    url: 'https://account.apple.com/account/manage',
    steps: [
      'Clique no botão abaixo e entre com o seu Apple ID.',
      'Em "Iniciar sessão e segurança", abra "Senhas específicas de app" e clique em +.',
      'Dê um nome (ex.: MARANDU MAIL) e cole a senha gerada no campo Senha aqui.',
    ],
  },
};
GUIDES['yahoo.com.br'] = GUIDES['yahoo.com']!;
GUIDES['me.com'] = GUIDES['icloud.com']!;
GUIDES['mac.com'] = GUIDES['icloud.com']!;

export function needsAppPassword(message: string | null | undefined): boolean {
  return !!message && /senha de app/i.test(message);
}

/** Passo a passo para criar a "senha de app" do provedor (aparece quando o login a exige). */
export function AppPasswordHelp({ email, mx }: { email: string; mx?: string | undefined }) {
  const domain = email.split('@')[1]?.toLowerCase() ?? '';
  // Contas Google Workspace (domínio próprio hospedado no Google) também usam o guia do Google.
  const guide = GUIDES[domain] ?? (mx && /gmail|google/i.test(mx) ? GOOGLE : undefined);
  return (
    <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-left text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
      <p className="flex items-center gap-2 font-semibold">
        <KeyRound className="size-4" aria-hidden /> Este e-mail precisa de uma “senha de app”
      </p>
      <p className="text-xs">
        Por segurança, {guide ? guide.provider : 'o seu provedor'} não aceita a senha normal em
        programas de e-mail. A senha de app é uma senha extra, criada só para o MARANDU MAIL; você
        pode apagá-la quando quiser, sem mudar a sua senha normal.
      </p>
      {guide ? (
        <>
          <ol className="list-decimal space-y-1 pl-5 text-xs">
            {guide.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <a
            href={guide.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
          >
            <ExternalLink className="size-3.5" aria-hidden /> Criar senha de app ({guide.provider})
          </a>
        </>
      ) : (
        <p className="text-xs">
          Procure por “senha de app” ou “senha de aplicativo” nas configurações de segurança da sua
          conta de e-mail, crie uma e cole no campo Senha.
        </p>
      )}
      <p>
        <Link
          to="/manual#senha-de-app"
          className="inline-flex items-center gap-1 text-xs underline"
        >
          <BookOpen className="size-3.5" aria-hidden /> Manual: senha de app, passo a passo
        </Link>
      </p>
    </div>
  );
}
