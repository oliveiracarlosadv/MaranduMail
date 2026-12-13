# Publicação

## GitHub Pages (oficial)

O workflow [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) gera o build com `MARANDU_BASE=/MaranduMail/` e publica a cada push na branch `main`.

Ativação (uma vez, pelo dono do repositório): **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Endereço: `https://oliveiracarlosadv.github.io/MaranduMail/`.

O script `scripts/spa-fallback.mjs` copia `index.html` para `404.html`, para que links diretos (ex.: `/MaranduMail/configuracoes`) funcionem.

## Outra hospedagem estática (instalação própria)

```bash
MARANDU_BASE=/ pnpm build
# publique o conteúdo de apps/web/dist
```

Configure a hospedagem para responder `index.html` em rotas desconhecidas e servir por **HTTPS** (obrigatório para Service Worker, OAuth e notificações). Se puder definir cabeçalhos, repita a CSP do `<meta>` como cabeçalho e acrescente `frame-ancestors 'none'`.

Na Etapa 2, cada instalação própria precisa dos próprios IDs de cliente OAuth ([EMAIL-PROVIDERS.md](EMAIL-PROVIDERS.md)) com as origens da sua hospedagem.
