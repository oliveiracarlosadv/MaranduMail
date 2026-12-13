<div align="center">

<a href="https://oliveiracarlosadv.github.io/MaranduMail/"><img src="docs/images/readme/banner.svg" alt="MARANDU MAIL — Seu e-mail. Suas contas. Uma única experiência." width="100%" /></a>

<br />

<a href="https://oliveiracarlosadv.github.io/MaranduMail/app/"><img src="docs/images/readme/btn-acessar.svg" alt="ACESSAR O APP" height="98" /></a>
<a href="https://oliveiracarlosadv.github.io/MaranduMail/app/caixa/entrada?instalar=1"><img src="docs/images/readme/btn-instalar.svg" alt="INSTALAR O WEB APP" height="98" /></a>
<a href="https://github.com/oliveiracarlosadv/MaranduMail/releases/latest"><img src="docs/images/readme/btn-baixar.svg" alt="BAIXAR PARA COMPUTADOR" height="98" /></a>

<a href="https://oliveiracarlosadv.github.io/MaranduMail/"><img src="docs/images/readme/btn-portal.svg" alt="PORTAL" height="76" /></a>
<a href="docs/MANUAL-DO-USUARIO.md"><img src="docs/images/readme/btn-manual.svg" alt="MANUAL" height="76" /></a>
<a href="docs/README.md"><img src="docs/images/readme/btn-docs.svg" alt="DOCUMENTAÇÃO" height="76" /></a>

<br />

[![CI](https://github.com/oliveiracarlosadv/MaranduMail/actions/workflows/ci.yml/badge.svg)](https://github.com/oliveiracarlosadv/MaranduMail/actions/workflows/ci.yml)
[![Publicação](https://github.com/oliveiracarlosadv/MaranduMail/actions/workflows/deploy.yml/badge.svg)](https://github.com/oliveiracarlosadv/MaranduMail/actions/workflows/deploy.yml)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-374D29)
![Versão](https://img.shields.io/badge/vers%C3%A3o-0.4.0-457029)
![PWA](https://img.shields.io/badge/PWA-instal%C3%A1vel-556B2F)

### Todas as suas contas de e-mail numa só caixa de entrada.<br />Grátis, sem propaganda e sem servidor no meio.

**Abra no navegador, instale como app ou baixe para Windows, macOS e Linux.**

</div>

<table>
  <tr>
    <td align="center" width="33%"><h3>📥 Qualquer e-mail</h3>IMAP, POP3 e SMTP no app de computador, com configuração automática. Senha nunca guardada.</td>
    <td align="center" width="33%"><h3>🔄 A cada 3 minutos</h3>Contagem até a próxima verificação e botão “Sincronizar agora”.</td>
    <td align="center" width="33%"><h3>🔒 Privado de verdade</h3>Seus dados ficam no seu aparelho. Sem servidor do app.</td>
  </tr>
  <tr>
    <td align="center"><h3>✨ IA local e gratuita</h3>Revisão de texto com a IA do Chrome ou o Ollama, sem enviar nada para a internet.</td>
    <td align="center"><h3>📱 Instalável</h3>Computador, Android e iPhone, em janela própria e offline.</td>
    <td align="center"><h3>🧩 Código aberto</h3>Licença MIT: use, estude, modifique e contribua.</td>
  </tr>
</table>

> **Estado atual:** versão **0.4.0**. O **app de computador** conecta **qualquer e-mail** (IMAP/POP3 + SMTP) só com o endereço e a senha; no navegador, entra-se com o Gmail. Dá para ler, escrever, responder, encaminhar e organizar. O editor completo vem nas próximas entregas (🚧).

## Índice

- [Sobre o projeto](#sobre-o-projeto)
- [Objetivos](#objetivos)
- [Público-alvo](#público-alvo)
- [Funcionalidades](#funcionalidades)
- [Capturas de tela](#capturas-de-tela)
- [Tecnologias](#tecnologias)
- [Requisitos](#requisitos)
- [Instalação e execução local](#instalação-e-execução-local)
- [Como conectar contas](#como-conectar-contas)
- [Funcionamento offline](#funcionamento-offline)
- [Armazenamento local e backup](#armazenamento-local-e-backup)
- [Segurança e privacidade](#segurança-e-privacidade)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Roteiro](#roteiro)
- [Documentação](#documentação)
- [Como contribuir](#como-contribuir)
- [Licença](#licença)
- [Criador](#criador)

## Sobre o projeto

O MARANDU MAIL reúne contas de e-mail diferentes numa só caixa de entrada, com interface moderna e um editor de mensagens com recursos de processador de texto. É um **web app sem servidor próprio**: tudo roda no navegador e os dados ficam no aparelho de quem usa. O acesso às contas será feito pelas APIs oficiais do **Gmail** e do **Microsoft Graph (Outlook / Microsoft 365)**, com login OAuth na página do próprio provedor.

“Marandu”, em tupi, quer dizer notícia, mensagem.

## Objetivos

- E-mail moderno, organizado e respeitoso com a privacidade.
- Uma única caixa de entrada para várias contas.
- Editor avançado, com ajuda de IA gratuita que roda no próprio computador.
- Gratuito, sem propaganda, sem assinatura e com código auditável.

## Público-alvo

Profissionais e pequenos escritórios que usam mais de uma conta de e-mail (Gmail e Outlook) e querem uma ferramenta única, gratuita e que não envie seus dados para servidores de terceiros além do próprio provedor de e-mail.

## Funcionalidades

| Recurso                                                                                          | Situação                                                                               |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| **App de computador** (Windows, macOS, Linux): **qualquer e-mail** por IMAP, POP3 e SMTP         | ✅ Pronto ([baixar](https://github.com/oliveiracarlosadv/MaranduMail/releases/latest)) |
| Configuração **automática** pelo endereço ou **manual**; senha **nunca guardada**                | ✅ Pronto                                                                              |
| **Entrar com o Gmail** no navegador (página oficial do Google; o app nunca vê a senha)           | ✅ Pronto ([como configurar](docs/CONECTAR-GMAIL.md))                                  |
| Caixa de entrada unificada e pastas (Favoritos, Enviados, Rascunhos, Arquivados, Spam, Lixeira)  | ✅ Pronto                                                                              |
| Verificação de novos e-mails a cada **3 minutos**, com contagem e **Sincronizar agora**          | ✅ Pronto                                                                              |
| Ler mensagens com segurança (scripts removidos, imagens externas bloqueadas até liberar), anexos | ✅ Pronto                                                                              |
| **Escrever**, responder, responder a todos, encaminhar, com anexos                               | ✅ Pronto (texto simples)                                                              |
| Arquivar, excluir, spam, favoritar, marcar como não lida                                         | ✅ Pronto                                                                              |
| Painel com cartões clicáveis                                                                     | ✅ Pronto                                                                              |
| Botão **Instalar o app** (PWA) e uso sem internet                                                | ✅ Pronto                                                                              |
| Atualização automática ao abrir, com tela de novidades                                           | ✅ Pronto                                                                              |
| Perfil com foto, ícone ou iniciais; tema claro/escuro; notificações                              | ✅ Pronto                                                                              |
| **Diretórios**: pasta para arquivos e pasta para backups                                         | ✅ Pronto (Chrome e Edge no computador)                                                |
| Backup manual e **automático** (diário ou semanal)                                               | ✅ Pronto                                                                              |
| IA de escrita gratuita e local (IA do Chrome ou Ollama)                                          | ✅ Configuração e teste                                                                |
| Entrar com Outlook e Microsoft 365                                                               | 🚧 Próxima entrega                                                                     |
| Editor estilo Word, assinaturas responsivas, modelos, revisão com IA no editor                   | 🚧 Etapa 4                                                                             |
| Pesquisa, rascunhos, agendamento                                                                 | 🚧 Etapas 3 e 5                                                                        |
| Contatos, filtros, marcadores, atalhos                                                           | 🚧 Etapa 6                                                                             |
| Escrever sem internet e enviar ao reconectar                                                     | 🚧 Etapa 7                                                                             |

## Capturas de tela

**App de computador: qualquer e-mail com configuração automática** (dados de exemplo)

<img src="docs/images/desktop-qualquer-email.png" alt="App de computador: tela Contas encontrou os servidores do UOL automaticamente" width="100%" />

<sub>As capturas usam contas e mensagens **de exemplo** (endereços @exemplo.com).</sub>

| Caixa de entrada unificada                                            | Escrever                                           |
| --------------------------------------------------------------------- | -------------------------------------------------- |
| ![Caixa de entrada com duas contas](docs/images/caixa-de-entrada.png) | ![Tela de nova mensagem](docs/images/escrever.png) |
| **Painel**                                                            | **Entrar com o Gmail**                             |
| ![Painel com sincronização e atalhos](docs/images/painel.png)         | ![Tela de contas](docs/images/contas.png)          |
| **Diretórios e backup automático**                                    | **Instalar o app**                                 |
| ![Configurações: Diretórios](docs/images/diretorios.png)              | ![Janela de instalação](docs/images/instalar.png)  |
| **Tela de novidades após atualizar**                                  | **Apresentação inicial**                           |
| ![O MARANDU MAIL foi atualizado](docs/images/novidades.png)           | ![Boas-vindas](docs/images/boas-vindas.png)        |

<p align="center"><img src="docs/images/celular.png" alt="Caixa de entrada no celular" width="300" /><br /><sub>No celular</sub></p>

## Tecnologias

React 19 · TypeScript 6 · Vite 8 · Tailwind CSS 4 · componentes no padrão shadcn/ui (Radix) · Lucide · React Router 7 · Dexie (IndexedDB) · vite-plugin-pwa / Workbox · Zod · DOMPurify · Vitest · Testing Library · Playwright · ESLint · Prettier · pnpm workspaces · GitHub Actions.

Detalhes e motivos em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) e em [docs/decisions](docs/decisions/).

## Requisitos

- **Para usar:** navegador moderno (Chrome, Edge, Safari ou Firefox recentes).
- **Para desenvolver:** Node.js 22 ou superior e pnpm 12 (`npm install -g pnpm`).

## Instalação e execução local

**Para usar, não precisa instalar nada:** abra o [app](https://oliveiracarlosadv.github.io/MaranduMail/app/) no navegador e, se quiser, instale-o como aplicativo.

Para rodar a partir do código:

```bash
git clone https://github.com/oliveiracarlosadv/MaranduMail.git
cd MaranduMail
pnpm install
pnpm dev
```

Abra o endereço mostrado no terminal (normalmente http://localhost:5173). Outros comandos: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Como conectar contas

**Qualquer e-mail (app de computador):** baixe o instalador em [Releases](https://github.com/oliveiracarlosadv/MaranduMail/releases/latest) (Windows `.exe`, macOS `.pkg` Apple Silicon ou Intel, Linux `.deb`). Em **Contas**, digite o e-mail e clique em **Configurar automaticamente**, ou em **Configurar manualmente** para informar servidor, porta e segurança. Digite a senha e clique em **Conectar**. A senha **não fica guardada**: ela vale até você fechar o app. Gmail, Yahoo e iCloud pedem uma **senha de app**. Guia: [docs/CONECTAR-QUALQUER-EMAIL.md](docs/CONECTAR-QUALQUER-EMAIL.md).

**Gmail no navegador:** abra **Contas → Entrar com Google**. Na primeira vez, o Google exige um **ID do cliente** gratuito do Google Cloud (não é senha). O passo a passo, de uns 10 minutos, está em [docs/CONECTAR-GMAIL.md](docs/CONECTAR-GMAIL.md). Se o dono da publicação já configurou o ID, basta clicar em **Entrar com Google**.

**Outlook e Microsoft 365:** próxima entrega.

## Funcionamento offline

Depois da primeira visita, o app abre sem internet (Service Worker) e mostra “Sem conexão” na barra do topo. Mensagens já sincronizadas ficam disponíveis. **E-mails novos só chegam com internet.** Ver [docs/PWA.md](docs/PWA.md).

## Armazenamento local e backup

Perfil, configurações, contas e mensagens sincronizadas ficam no **IndexedDB** do navegador. Em Configurações → Backup é possível salvar um arquivo `.json` (perfil, configurações e lista de contas, sem senhas, tokens ou mensagens) numa pasta escolhida ou em Downloads, e restaurá-lo. Ver [docs/DATABASE.md](docs/DATABASE.md).

## Segurança e privacidade

Sem servidor próprio; login oficial OAuth; tokens só na memória; HTML recebido sanitizado; imagens remotas bloqueadas; política CSP; IA local. Ver [SECURITY.md](SECURITY.md) e [docs/SECURITY.md](docs/SECURITY.md).

## Estrutura do projeto

```
apps/web/              aplicativo (React + PWA), publicado em /MaranduMail/app/
site/                  portal (página de apresentação), publicado em /MaranduMail/
packages/shared/       utilitários comuns
packages/email-core/   EMAIL PROVIDER ADAPTER, modelos e agendador de sincronização
packages/email-html/   sanitização do HTML das mensagens
packages/ui/           componentes de interface
tests/e2e/             testes de ponta a ponta (Playwright)
docs/                  documentação e decisões de arquitetura
scripts/               ícones e utilitários de build
```

## Roteiro

Oito etapas, descritas em [docs/ROADMAP.md](docs/ROADMAP.md).

## Documentação

| Documento                                                                                                         | Conteúdo                        |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| [Manual do usuário](docs/MANUAL-DO-USUARIO.md)                                                                    | Como usar o app                 |
| [Primeiros passos](docs/GETTING-STARTED.md)                                                                       | Para quem vai usar ou testar    |
| [Instalação](docs/INSTALLATION.md) · [Configuração](docs/CONFIGURATION.md) · [Publicação](docs/DEPLOYMENT.md)     | Instalar, configurar e publicar |
| [Arquitetura](docs/ARCHITECTURE.md) · [Dados locais](docs/DATABASE.md) · [Interfaces internas](docs/API.md)       | Como o sistema é construído     |
| [Provedores de e-mail](docs/EMAIL-PROVIDERS.md) · [Editor](docs/EMAIL-EDITOR.md) · [PWA](docs/PWA.md)             | Integrações e recursos          |
| [Segurança](docs/SECURITY.md) · [Problemas comuns](docs/TROUBLESHOOTING.md) · [Perguntas frequentes](docs/FAQ.md) | Suporte                         |
| [Desenvolvimento](docs/DEVELOPMENT.md) · [Roteiro](docs/ROADMAP.md) · [Decisões](docs/decisions/)                 | Para quem contribui             |

## Como contribuir

Leia [CONTRIBUTING.md](CONTRIBUTING.md) e o [Código de Conduta](CODE_OF_CONDUCT.md). Suporte: [SUPPORT.md](SUPPORT.md).

## Licença

[MIT](LICENSE) © 2026 Lex Tecnologias. As dependências mantêm suas próprias licenças.

## Criador

Criado por **Carlos Alexandre Albuquerque Oliveira**, advogado em Belém (PA) e fundador da **Lex Tecnologias**, que desenvolve ferramentas gratuitas e abertas para advogados e pequenos escritórios. _Tecnologia de advogado para advogado._

---

<div align="center">

### Pronto para experimentar?

<a href="https://oliveiracarlosadv.github.io/MaranduMail/app/"><img src="docs/images/readme/btn-acessar.svg" alt="ACESSAR O APP" height="98" /></a>
<a href="https://oliveiracarlosadv.github.io/MaranduMail/app/caixa/entrada?instalar=1"><img src="docs/images/readme/btn-instalar.svg" alt="INSTALAR O WEB APP" height="98" /></a>
<a href="https://github.com/oliveiracarlosadv/MaranduMail/releases/latest"><img src="docs/images/readme/btn-baixar.svg" alt="BAIXAR PARA COMPUTADOR" height="98" /></a>

<sub>Funciona no navegador do computador e do celular · gratuito · sem cadastro no MARANDU MAIL</sub>

</div>
