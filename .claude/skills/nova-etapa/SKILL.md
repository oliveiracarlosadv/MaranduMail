---
name: nova-etapa
description: Checklist para concluir uma etapa do roteiro do MARANDU MAIL (testes, docs, changelog, versão).
---

1. `pnpm check` e `pnpm test:e2e` passando.
2. Atualizar `CHANGELOG.md` (nova versão), versão em `package.json` e `apps/web/package.json`.
3. Atualizar README (tabela de funcionalidades), `docs/ROADMAP.md`, manual (Markdown e página `/manual`).
4. Registrar ADRs novas em `docs/decisions/`.
5. Commit, tag `vX.Y.Z` e push (o workflow publica no GitHub Pages).
