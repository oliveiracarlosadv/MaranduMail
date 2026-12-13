# Changelog

Todas as mudanças relevantes deste projeto. Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [0.2.0] - 2026-12-13

### Adicionado

- Portal do projeto no GitHub Pages (`site/`): apresentação, recursos, como funciona, privacidade, instalação, documentação, criador e botão **ACESSAR O APP**.
- Script `pnpm build:pages`, que monta o site com o portal na raiz e o app em `/app/`; servidor de teste que imita o GitHub Pages.
- Link para o portal em Configurações → Sobre.
- README em formato de chamada para ação: banner metálico, botão grande **ACESSAR O APP** e botões Portal, Manual e Documentação (imagens em `docs/images/readme/`), selos e quadro de destaques.
- Botões do portal mais chamativos: verde com brilho que pulsa, reflexo animado e seta (as animações respeitam a opção de reduzir movimento).
- Testes de ponta a ponta do portal (botão de acesso, link direto para telas do app e endereços inexistentes).

### Adicionado (instalação e atualização)
- Botão **Instalar o app** no topo do app, com janela de instalação (instala na hora onde o navegador permite; nos outros, mostra o passo a passo). Botão **INSTALAR O WEB APP** no portal e no README.
- Atualização automática: ao abrir, o app procura uma versão nova e, se houver, instala e recarrega (tela "Atualizando…"). Se a versão nova surgir com o app em uso, ela entra na próxima abertura. Depois aparece a tela **"O MARANDU MAIL foi atualizado"** com as novidades (`apps/web/src/lib/release-notes.ts`).

### Alterado

- O app passou a ser publicado em `https://oliveiracarlosadv.github.io/MaranduMail/app/`; endereços fora de `/app/` voltam para o portal.

## [0.1.0] — 2026-12-13

Etapa 1 — Fundação.

### Adicionado

- Monorepo pnpm com `apps/web` e os pacotes `shared`, `email-core`, `email-html` e `ui`.
- Interface **EMAIL PROVIDER ADAPTER** e modelos de domínio independentes de provedor.
- Agendador de sincronização: a cada 3 minutos por padrão (1–60), sem rodadas sobrepostas, pausa sem internet, backoff após falhas, informa a próxima verificação.
- Motor de sincronização incremental que grava pastas e mensagens no IndexedDB e identifica e-mails novos para notificação.
- Sanitização do HTML recebido: remove scripts, formulários, iframes e SVG; bloqueia imagens remotas por padrão; neutraliza links perigosos.
- App web: caixa de entrada unificada e pastas padrão, Painel com cartões clicáveis, barra de contagem com “Sincronizar agora”, Contas, Configurações (perfil com foto ou ícone, aparência, sincronização, notificações, IA de escrita local, backup e pastas, instalar o app, privacidade, sobre) e Manual.
- Apresentação na primeira abertura.
- PWA: manifesto, Service Worker, aviso de nova versão, abertura offline, ícone metálico minimalista.
- Política de segurança de conteúdo (CSP) no build de produção.
- Testes: 35 unitários e de componentes (Vitest) e 16 de ponta a ponta (Playwright, computador e celular).
- Documentação, arquivos open source e GitHub Actions (CI e publicação no GitHub Pages).
