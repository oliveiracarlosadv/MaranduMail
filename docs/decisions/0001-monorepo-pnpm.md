# 0001 — Monorepo com pnpm workspaces

**Data:** 2026-12-13 · **Situação:** aceita

**Contexto:** o projeto separa app, núcleo de e-mail, HTML e interface, e terá adaptadores por provedor.
**Decisão:** pnpm workspaces; pacotes exportam TypeScript direto, compilado pelo Vite do app. Sem Turborepo por enquanto (poucos pacotes, sem build próprio).
**Consequências:** instalação rápida e sem duplicação; se os pacotes passarem a ter build, reavaliar Turborepo.
