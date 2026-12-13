<div align="center">

<a href="https://oliveiracarlosadv.github.io/MaranduMail/"><img src="docs/images/readme/banner.svg" alt="MARANDU MAIL — Seu e-mail. Suas contas. Uma única experiência." width="100%" /></a>

<br />

<a href="https://oliveiracarlosadv.github.io/MaranduMail/app/"><img src="docs/images/readme/btn-acessar.svg" alt="ACESSAR O APP" height="98" /></a>
<a href="https://oliveiracarlosadv.github.io/MaranduMail/app/caixa/entrada?instalar=1"><img src="docs/images/readme/btn-instalar.svg" alt="INSTALAR O WEB APP" height="98" /></a>

<a href="https://oliveiracarlosadv.github.io/MaranduMail/"><img src="docs/images/readme/btn-portal.svg" alt="PORTAL" height="76" /></a>
<a href="docs/MANUAL-DO-USUARIO.md"><img src="docs/images/readme/btn-manual.svg" alt="MANUAL" height="76" /></a>
<a href="docs/README.md"><img src="docs/images/readme/btn-docs.svg" alt="DOCUMENTAÇÃO" height="76" /></a>

<br />

[![CI](https://github.com/oliveiracarlosadv/MaranduMail/actions/workflows/ci.yml/badge.svg)](https://github.com/oliveiracarlosadv/MaranduMail/actions/workflows/ci.yml)
[![Publicação](https://github.com/oliveiracarlosadv/MaranduMail/actions/workflows/deploy.yml/badge.svg)](https://github.com/oliveiracarlosadv/MaranduMail/actions/workflows/deploy.yml)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-374D29)
![Versão](https://img.shields.io/badge/vers%C3%A3o-0.1.0-457029)
![PWA](https://img.shields.io/badge/PWA-instal%C3%A1vel-556B2F)

### Todas as suas contas de e-mail numa só caixa de entrada.<br />Grátis, sem propaganda e sem servidor no meio.

**Abra no navegador, instale como app e use até sem internet.**

</div>

<table>
  <tr>
    <td align="center" width="33%"><h3>📥 Uma caixa só</h3>Gmail e Outlook juntos, cada conta com sua cor.</td>
    <td align="center" width="33%"><h3>🔄 A cada 3 minutos</h3>Contagem até a próxima verificação e botão “Sincronizar agora”.</td>
    <td align="center" width="33%"><h3>🔒 Privado de verdade</h3>Seus dados ficam no seu aparelho. Sem servidor do app.</td>
  </tr>
  <tr>
    <td align="center"><h3>✨ IA local e gratuita</h3>Revisão de texto com a IA do Chrome ou o Ollama, sem enviar nada para a internet.</td>
    <td align="center"><h3>📱 Instalável</h3>Computador, Android e iPhone, em janela própria e offline.</td>
    <td align="center"><h3>🧩 Código aberto</h3>Licença MIT: use, estude, modifique e contribua.</td>
  </tr>
</table>

> **Estado atual:** versão **0.1.0 — Etapa 1 (Fundação)**. A estrutura do app, o painel, as configurações, o manual, a apresentação inicial, o PWA e o motor de sincronização estão prontos. **A conexão de contas Gmail e Outlook ainda não está disponível** (Etapa 2). Itens ainda não feitos aparecem marcados como **FUTURA IMPLEMENTAÇÃO**.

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

| Recurso                                                                                                | Situação                                                     |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Caixa de entrada unificada e pastas padrão (Favoritos, Enviados, Rascunhos, Arquivados, Spam, Lixeira) | Pronto (lista as mensagens sincronizadas)                    |
| Painel (dashboard) com cartões clicáveis                                                               | Pronto                                                       |
| Barra de contagem até a próxima sincronização + **Sincronizar agora**                                  | Pronto                                                       |
| Verificação automática a cada **3 minutos** (configurável de 1 a 60)                                   | Pronto (motor pronto; sincroniza contas a partir da Etapa 2) |
| Apresentação na primeira abertura                                                                      | Pronto                                                       |
| Perfil com foto, ícone ou iniciais                                                                     | Pronto                                                       |
| Tema claro, escuro ou do sistema; densidade da lista                                                   | Pronto                                                       |
| Notificações de novos e-mails                                                                          | Pronto (disparadas pela sincronização)                       |
| IA de escrita gratuita e local (IA do Chrome ou Ollama) — configuração e teste                         | Pronto                                                       |
| Backup e restauração; escolha de pasta para backups e documentos                                       | Pronto                                                       |
| Instalação como app (PWA) e abertura sem internet                                                      | Pronto                                                       |
| Manual dentro do app                                                                                   | Pronto                                                       |
| Conectar contas Gmail e Outlook                                                                        | **FUTURA IMPLEMENTAÇÃO** (Etapa 2)                           |
| Ler, responder, encaminhar, arquivar, excluir, pesquisar                                               | **FUTURA IMPLEMENTAÇÃO** (Etapa 3)                           |
| Editor estilo Word, assinaturas responsivas, modelos, revisão com IA                                   | **FUTURA IMPLEMENTAÇÃO** (Etapa 4)                           |
| Envio, anexos, rascunhos, agendamento                                                                  | **FUTURA IMPLEMENTAÇÃO** (Etapa 5)                           |
| Contatos, filtros, marcadores, atalhos                                                                 | **FUTURA IMPLEMENTAÇÃO** (Etapa 6)                           |
| Escrever offline e enviar ao reconectar                                                                | **FUTURA IMPLEMENTAÇÃO** (Etapa 7)                           |

## Capturas de tela

| Apresentação inicial                                 | Painel                            |
| ---------------------------------------------------- | --------------------------------- |
| ![Apresentação inicial](docs/images/boas-vindas.png) | ![Painel](docs/images/painel.png) |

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

**FUTURA IMPLEMENTAÇÃO (Etapa 2).** O passo a passo para criar as credenciais do Google Cloud e do Microsoft Entra já está em [docs/EMAIL-PROVIDERS.md](docs/EMAIL-PROVIDERS.md).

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

<sub>Funciona no navegador do computador e do celular · gratuito · sem cadastro no MARANDU MAIL</sub>

</div>
