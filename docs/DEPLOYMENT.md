# Publicação

## GitHub Pages (oficial)

| Endereço                                               | Conteúdo                                             |
| ------------------------------------------------------ | ---------------------------------------------------- |
| `https://oliveiracarlosadv.github.io/MaranduMail/`     | Portal (pasta `site/`) com o botão **ACESSAR O APP** |
| `https://oliveiracarlosadv.github.io/MaranduMail/app/` | Aplicativo (`apps/web`)                              |

O workflow [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) roda `pnpm build:pages` e publica a pasta `_site/` a cada push na branch `main`.

Ativação (uma vez, pelo dono do repositório): **Settings → Pages → Build and deployment → Source: GitHub Actions**. Depois, rode o workflow “Publicar no GitHub Pages” (aba Actions → Run workflow) ou faça um novo push.

O que o `scripts/build-pages.mjs` faz:

1. gera o app com `MARANDU_BASE=/MaranduMail/app/`;
2. copia o portal (`site/`), o ícone e a captura de tela para `_site/`;
3. copia o app para `_site/app/`;
4. usa o `index.html` do app como `404.html` da raiz. O GitHub Pages só usa esse arquivo, e assim links diretos como `/MaranduMail/app/configuracoes` funcionam. Endereços fora de `/app/` voltam para o portal.

Para testar localmente: `pnpm build:pages && node scripts/serve-pages.mjs` e abra `http://localhost:4173/MaranduMail/`.

## Outra hospedagem estática (instalação própria)

```bash
MARANDU_BASE=/ pnpm build
# publique o conteúdo de apps/web/dist
```

Configure a hospedagem para responder `index.html` em rotas desconhecidas e servir por **HTTPS** (obrigatório para Service Worker, OAuth e notificações). Se puder definir cabeçalhos, repita a CSP do `<meta>` como cabeçalho e acrescente `frame-ancestors 'none'`.

Na Etapa 2, cada instalação própria precisa dos próprios IDs de cliente OAuth ([EMAIL-PROVIDERS.md](EMAIL-PROVIDERS.md)) com as origens da sua hospedagem.
