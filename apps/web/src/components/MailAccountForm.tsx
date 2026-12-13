import { Button, Input, Label, cn } from '@marandu/ui';
import { CheckCircle2, LoaderCircle, Wand2 } from 'lucide-react';
import { useState } from 'react';
import { connectMailAccount } from '../lib/accounts';
import { AppPasswordHelp, needsAppPassword } from './AppPasswordHelp';
import type { MailServers, ServerSettings } from '../lib/db';
import { desktopApi } from '../lib/desktop';
import { useProfile } from '../lib/profile';
import { useSync } from '../lib/sync-context';
import { isValidEmail } from '../providers/addresses';

interface AutoConfig {
  incoming: ServerSettings & { protocol: 'imap' | 'pop3' };
  alternative?: ServerSettings & { protocol: 'imap' | 'pop3' };
  outgoing: ServerSettings;
  source: 'conhecido' | 'dominio' | 'thunderbird' | 'mx' | 'palpite';
  providerName?: string;
  note?: string;
}

const SOURCE: Record<AutoConfig['source'], string> = {
  conhecido: 'provedor conhecido',
  dominio: 'configuração publicada pelo seu provedor',
  thunderbird: 'base pública do Thunderbird',
  mx: 'hospedagem do seu domínio',
  palpite: 'palpite (confira com o seu provedor)',
};

function ServerFields({
  title,
  value,
  onChange,
  protocol,
  onProtocol,
}: {
  title: string;
  value: ServerSettings;
  onChange: (v: ServerSettings) => void;
  protocol?: 'imap' | 'pop3';
  onProtocol?: (p: 'imap' | 'pop3') => void;
}) {
  const id = title.toLowerCase().replace(/\W+/g, '-');
  return (
    <fieldset className="space-y-2 rounded-lg border border-border p-3">
      <legend className="px-1 text-sm font-semibold">{title}</legend>
      {protocol && onProtocol && (
        <div className="flex gap-2" role="radiogroup" aria-label="Protocolo de recebimento">
          {(['imap', 'pop3'] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={protocol === p}
              onClick={() => {
                onProtocol(p);
                onChange({
                  ...value,
                  port:
                    value.security === 'tls'
                      ? p === 'imap'
                        ? 993
                        : 995
                      : p === 'imap'
                        ? 143
                        : 110,
                });
              }}
              className={cn(
                'rounded-md border px-3 py-1 text-sm',
                protocol === p ? 'border-primary bg-primary/10 font-medium' : 'border-border',
              )}
            >
              {p === 'imap' ? 'IMAP (recomendado)' : 'POP3'}
            </button>
          ))}
        </div>
      )}
      <div className="grid gap-2 sm:grid-cols-[1fr_6rem]">
        <div>
          <Label htmlFor={`${id}-host`}>Servidor</Label>
          <Input
            id={`${id}-host`}
            value={value.host}
            spellCheck={false}
            autoCapitalize="none"
            onChange={(e) => onChange({ ...value, host: e.target.value.trim() })}
          />
        </div>
        <div>
          <Label htmlFor={`${id}-port`}>Porta</Label>
          <Input
            id={`${id}-port`}
            inputMode="numeric"
            value={String(value.port)}
            onChange={(e) =>
              onChange({ ...value, port: Number(e.target.value.replace(/\D/g, '')) || 0 })
            }
          />
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <Label htmlFor={`${id}-sec`}>Segurança</Label>
          <select
            id={`${id}-sec`}
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
            value={value.security}
            onChange={(e) =>
              onChange({ ...value, security: e.target.value as ServerSettings['security'] })
            }
          >
            <option value="tls">SSL/TLS</option>
            <option value="starttls">STARTTLS</option>
          </select>
        </div>
        <div>
          <Label htmlFor={`${id}-user`}>Usuário</Label>
          <Input
            id={`${id}-user`}
            value={value.username}
            spellCheck={false}
            autoCapitalize="none"
            onChange={(e) => onChange({ ...value, username: e.target.value.trim() })}
          />
        </div>
      </div>
    </fieldset>
  );
}

/** Conectar qualquer e-mail: configuração automática ou manual. A senha vai para o cofre do sistema. */
export function MailAccountForm({ onDone }: { onDone?: () => void }) {
  const { checkNow } = useSync();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const profile = useProfile();
  const [name, setName] = useState<string | null>(null);
  const displayName = name ?? (profile.name && profile.name !== 'MARANDU MAIL' ? profile.name : '');
  const [outPassword, setOutPassword] = useState('');
  const [separate, setSeparate] = useState(false);
  const [config, setConfig] = useState<AutoConfig | null>(null);
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState<'auto' | 'connect' | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const blank = (e: string): AutoConfig => {
    const domain = e.split('@')[1] ?? '';
    return {
      source: 'palpite',
      incoming: {
        protocol: 'imap',
        host: domain ? `imap.${domain}` : '',
        port: 993,
        security: 'tls',
        username: e,
      },
      outgoing: { host: domain ? `smtp.${domain}` : '', port: 465, security: 'tls', username: e },
    };
  };

  const auto = async () => {
    if (!isValidEmail(email)) {
      setMsg({ ok: false, text: 'Digite um e-mail válido.' });
      return;
    }
    setBusy('auto');
    setMsg(null);
    try {
      const c = await desktopApi<AutoConfig>('autoconfig', { email: email.trim() });
      setConfig(c);
      setManual(c.source === 'palpite');
    } catch (e) {
      setConfig(blank(email.trim()));
      setManual(true);
      setMsg({
        ok: false,
        text: e instanceof Error ? e.message : 'Não foi possível descobrir. Preencha manualmente.',
      });
    } finally {
      setBusy(null);
    }
  };

  const connect = async () => {
    if (!config) return;
    if (!password) {
      setMsg({ ok: false, text: 'Digite a senha.' });
      return;
    }
    setBusy('connect');
    setMsg(null);
    const servers: MailServers = {
      incoming: config.incoming,
      outgoing: config.outgoing,
      ...(separate ? { separateOutgoingPassword: true } : {}),
    };
    try {
      const acc = await connectMailAccount(
        email,
        servers,
        {
          password,
          ...(separate && outPassword ? { outgoingPassword: outPassword } : {}),
        },
        displayName,
      );
      setPassword('');
      setOutPassword('');
      setMsg({ ok: true, text: `${acc.email} conectada. Buscando os e-mails…` });
      void checkNow();
      onDone?.();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Não foi possível conectar.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void (config ? connect() : auto());
      }}
    >
      <div>
        <Label htmlFor="mail-email">E-mail</Label>
        <Input
          id="mail-email"
          type="email"
          autoComplete="email"
          placeholder="voce@seuprovedor.com.br"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setConfig(null);
          }}
        />
      </div>

      {!config && (
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy !== null}>
            {busy === 'auto' ? <LoaderCircle className="animate-spin" /> : <Wand2 />} Configurar
            automaticamente
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setConfig(blank(email.trim()));
              setManual(true);
            }}
          >
            Configurar manualmente
          </Button>
        </div>
      )}

      {config && (
        <>
          {!manual && (
            <div className="rounded-lg bg-primary/10 p-3 text-sm">
              <p className="flex items-center gap-2 font-medium text-primary">
                <CheckCircle2 className="size-4" /> Encontrado
                {config.providerName ? `: ${config.providerName}` : ''}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Recebe por {config.incoming.protocol.toUpperCase()} em {config.incoming.host}:
                {config.incoming.port} · envia por SMTP em {config.outgoing.host}:
                {config.outgoing.port} · fonte: {SOURCE[config.source]}.{' '}
                <button
                  type="button"
                  className="text-primary underline"
                  onClick={() => setManual(true)}
                >
                  Ajustar
                </button>
              </p>
            </div>
          )}
          {config.note && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
              {config.note}
            </p>
          )}
          {manual && (
            <div className="grid gap-3 lg:grid-cols-2">
              <ServerFields
                title="Recebimento"
                value={config.incoming}
                protocol={config.incoming.protocol}
                onProtocol={(p) =>
                  setConfig((c) => (c ? { ...c, incoming: { ...c.incoming, protocol: p } } : c))
                }
                onChange={(v) =>
                  setConfig((c) =>
                    c ? { ...c, incoming: { ...v, protocol: c.incoming.protocol } } : c,
                  )
                }
              />
              <ServerFields
                title="Envio (SMTP)"
                value={config.outgoing}
                onChange={(v) => setConfig((c) => (c ? { ...c, outgoing: v } : c))}
              />
            </div>
          )}
          <div>
            <Label htmlFor="mail-name">Nome de exibição</Label>
            <Input
              id="mail-name"
              autoComplete="name"
              placeholder="Ex.: Carlos Oliveira · Escritório Silva"
              maxLength={80}
              value={displayName}
              onChange={(e) => setName(e.target.value)}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              É o nome que aparece para quem recebe os seus e-mails, ao lado do endereço.
            </p>
          </div>
          <div>
            <Label htmlFor="mail-password">Senha</Label>
            <Input
              id="mail-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              A senha é pedida <strong>uma vez só</strong> e fica guardada criptografada pelo cofre
              do seu computador (Keychain, Windows ou chaveiro do Linux). Nunca vai para o backup
              nem para a nuvem.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={separate}
              onChange={(e) => setSeparate(e.target.checked)}
            />{' '}
            A senha de envio (SMTP) é diferente
          </label>
          {separate && (
            <div>
              <Label htmlFor="mail-out-password">Senha de envio</Label>
              <Input
                id="mail-out-password"
                type="password"
                value={outPassword}
                onChange={(e) => setOutPassword(e.target.value)}
              />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg" disabled={busy !== null}>
              {busy === 'connect' ? <LoaderCircle className="animate-spin" /> : null}{' '}
              {busy === 'connect' ? 'Conferindo…' : 'Conectar'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setConfig(null)}>
              Voltar
            </Button>
          </div>
        </>
      )}
      {msg && !msg.ok && needsAppPassword(msg.text) && (
        <AppPasswordHelp email={email} mx={config?.incoming.host} />
      )}
      {msg && (
        <p
          role={msg.ok ? 'status' : 'alert'}
          className={msg.ok ? 'text-sm text-primary' : 'text-sm text-destructive'}
        >
          {msg.text}
        </p>
      )}
    </form>
  );
}
