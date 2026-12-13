# Como contribuir

Obrigado pelo interesse no MARANDU MAIL!

## Antes de começar

- Leia o [Código de Conduta](CODE_OF_CONDUCT.md).
- Problemas de segurança **não** vão para issues públicas: siga o [SECURITY.md](SECURITY.md).
- Para mudanças grandes, abra uma issue antes para combinar a abordagem.

## Ambiente

```bash
pnpm install
pnpm dev          # app em modo de desenvolvimento
pnpm check        # lint + tipagem + testes + build
pnpm test:e2e     # testes de ponta a ponta (rode antes: npx playwright install chromium)
```

Detalhes em [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Regras

1. TypeScript estrito; sem `any` sem justificativa.
2. Nenhum botão sem ação e nenhuma funcionalidade simulada. O que não está pronto não aparece, ou aparece marcado como FUTURA IMPLEMENTAÇÃO.
3. Nunca gravar tokens ou senhas em `localStorage`, IndexedDB ou logs.
4. Todo HTML vindo de mensagens passa por `@marandu/email-html`.
5. Toda funcionalidade nova tem teste e documentação (incluindo o manual em `docs/MANUAL-DO-USUARIO.md` e a página `/manual`).
6. Atualize o `CHANGELOG.md` na seção “Não lançado”.
7. Textos da interface em português do Brasil.

## Commits e pull requests

- Mensagens no imperativo e em português (ex.: “Adiciona filtro por período”).
- Um assunto por pull request; preencha o modelo.
- A CI precisa passar.
