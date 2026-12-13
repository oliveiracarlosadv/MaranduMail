import { Button, Input, Label } from '@marandu/ui';
import { useState } from 'react';
import { updateSettings, useSettings } from '../lib/settings';

export const GMAIL_GUIDE_URL =
  'https://github.com/oliveiracarlosadv/MaranduMail/blob/main/docs/CONECTAR-GMAIL.md';

const CLIENT_ID = /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/;

/** Campo para colar o ID do cliente OAuth do Google (código público, não é senha). */
export function GoogleClientIdForm({ compact = false }: { compact?: boolean }) {
  const { googleClientId } = useSettings();
  const [draft, setDraft] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const value = draft ?? googleClientId;
  const save = async () => {
    const v = value.trim();
    if (v && !CLIENT_ID.test(v)) {
      setMsg({
        ok: false,
        text: 'Isso não parece um ID do cliente. Ele termina em ".apps.googleusercontent.com".',
      });
      return;
    }
    await updateSettings({ googleClientId: v });
    setDraft(null);
    setMsg({
      ok: true,
      text: v ? 'ID salvo. Agora clique em "Entrar com Google".' : 'ID removido.',
    });
  };
  return (
    <div className="space-y-2">
      <Label htmlFor="google-client-id">ID do cliente do Google</Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="google-client-id"
          placeholder="123456789-abc….apps.googleusercontent.com"
          value={value}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button onClick={() => void save()}>Salvar</Button>
      </div>
      {!compact && (
        <p className="text-xs text-muted-foreground">
          O Google exige que cada instalação do app tenha esse ID, criado gratuitamente no Google
          Cloud. Ele não é senha. Leva cerca de 10 minutos:{' '}
          <a
            className="text-primary underline"
            href={GMAIL_GUIDE_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            veja o passo a passo
          </a>
          .
        </p>
      )}
      {msg && (
        <p role="status" className={msg.ok ? 'text-sm text-primary' : 'text-sm text-destructive'}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
