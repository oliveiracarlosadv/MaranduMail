import { useLiveQuery } from 'dexie-react-hooks';
import { Palette } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { db } from '../lib/db';
import { activateProfile, ensureProfiles } from '../lib/style-profiles';

/** Mostra, ao escrever, qual perfil de estilos do editor está em uso e permite trocar na hora. */
export function EditorProfileBar() {
  const profiles = useLiveQuery(() => db.styleProfiles.toArray(), [], []);
  useEffect(() => {
    void ensureProfiles();
  }, []);
  const active = profiles.find((p) => p.active) ?? profiles[0];
  const sorted = [...profiles].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2 text-sm"
      aria-label="Perfil do editor"
      role="group"
    >
      <Palette className="size-4 text-primary" aria-hidden />
      <label htmlFor="perfil-editor" className="font-medium">
        Perfil do editor
      </label>
      {profiles.length > 1 ? (
        <select
          id="perfil-editor"
          className="h-8 rounded-md border border-input bg-background px-2"
          value={active?.id ?? ''}
          onChange={(e) => void activateProfile(e.target.value)}
        >
          {sorted.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      ) : (
        <output id="perfil-editor" className="rounded-md bg-primary/10 px-2 py-1 text-primary">
          {active?.name ?? 'Meu estilo'}
        </output>
      )}
      <span className="text-xs text-muted-foreground">
        fontes, tamanhos e parágrafos dos títulos e do corpo do texto
      </span>
      <Link
        to="/configuracoes#estilos"
        className="ml-auto text-xs text-primary underline-offset-2 hover:underline"
      >
        Editar perfis
      </Link>
    </div>
  );
}
