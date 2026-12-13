# Instalação

## Usar sem instalar nada

- Portal: `https://oliveiracarlosadv.github.io/MaranduMail/` (botão **ACESSAR O APP**).
- App direto: `https://oliveiracarlosadv.github.io/MaranduMail/app/`.

Os endereços funcionam depois que o GitHub Pages estiver ativado (ver [DEPLOYMENT.md](DEPLOYMENT.md)).

## Instalar como aplicativo (PWA)

Dentro do app: **Configurações → Instalar o app**. Resumo:

| Navegador                  | Como                                                        |
| -------------------------- | ----------------------------------------------------------- |
| Chrome / Edge (computador) | Ícone de instalar na barra de endereço ou menu ⋮ → Instalar |
| Android (Chrome)           | Menu ⋮ → Instalar app                                       |
| iPhone / iPad (Safari)     | Compartilhar → Adicionar à Tela de Início                   |
| Safari (Mac)               | Arquivo → Adicionar ao Dock                                 |
| Firefox (computador)       | Não instala web apps; use pela aba                          |

## Rodar a partir do código

Requisitos: Node.js ≥ 22 e pnpm 12.

```bash
npm install -g pnpm
git clone https://github.com/oliveiracarlosadv/MaranduMail.git
cd MaranduMail
pnpm install
pnpm dev
```

Build de produção: `pnpm build` (saída em `apps/web/dist`). Para servir num subcaminho: `MARANDU_BASE=/MaranduMail/ pnpm build`.
