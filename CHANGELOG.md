# Changelog

Todas as mudanças relevantes deste projeto. Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [0.9.4] - 2026-12-14

### Corrigido

- **Travamento ao colar textos muito grandes** (folha A4): a quebra de página automática usava `posAtCoords`, que mede letra por letra; num parágrafo de 100 mil caracteres cada tecla levava ~22 s. Agora a linha é achada por busca binária (~17 medições) e o recálculo das folhas espera uma pausa de 150 ms na digitação. Mesmo parágrafo: 5 teclas em ~0,04 s.

### Interno

- `scripts/instaladores-locais-drive.sh`: gera os 4 instaladores neste computador e os põe no Drive antes do envio ao GitHub.

## [0.9.3] - 2026-12-14

### Alterado

- **Sincronização por escopo:** cada rodada IMAP sincroniza a Caixa de entrada e só as pastas abertas na tela (`scope` com papéis e caminhos); abrir uma pasta dispara a sincronização dela. Antes, toda rodada percorria todas as pastas (até 66) e nada aparecia até o fim.
- **Caixa de entrada completa:** primeira rodada traz os 300 mais novos; as seguintes baixam os antigos em lotes de 500 (`oldest`/`complete` no estado da pasta) e o app emenda outra rodada logo em seguida enquanto houver mais.
- **Lista:** 200 por vez com “Mostrar mais antigos” (antes cortava em 500).

## [0.9.2] - 2026-12-14

### Adicionado

- **Barra de progresso do envio com anexos** (0–100%), medida pelos bytes que já saíram: SMTP envia em pedaços de 64 KB e o app consulta o andamento (`send-progress`, só números); no Gmail, progresso do upload pelo navegador. 100% só depois da confirmação do servidor (até lá, no máximo 99%).

### Alterado

- **+ Salvar contato** (mensagem aberta e destinatários no Escrever) abre a ficha completa do contato, já com nome e e-mail, em vez de salvar direto.

## [0.9.1] - 2026-12-14

### Adicionado

- **Quebra de página automática** na folha A4 (só na tela): o que passa da margem de baixo continua no topo da folha seguinte; parágrafos longos são divididos na linha certa.

### Alterado

- **Fontes:** só as do Gmail; as demais viram a mais parecida ao enviar (Palatino → Georgia etc.). Removidas as fontes empacotadas (@fontsource).
- **Texto uniforme no e-mail e no editor:** títulos, subtítulos e destaque na fonte do Corpo e nunca menores que ele.
- **Enviar:** sincroniza no clique; a resposta vem depois do SMTP e a cópia em Enviados (IMAP APPEND) sobe em segundo plano. Sincroniza de novo em 10 s e 40 s.

### Corrigido

- Lacunas no Gmail: linhas em branco seguidas viram uma só, sem margem; tiradas as do começo e do fim.
- Menu “Mover para…” transparente (cor de tema inexistente).

## [0.9.0] - 2026-12-14

### Adicionado

- **Mover para…** na mensagem aberta e nas listas (Entrada, pastas, Enviados): pastas da conta, Caixa de entrada e Arquivados.
- **Nova pasta**: pelo “+” ao lado da conta no menu, ou “Nova pasta…” dentro do “Mover para…” (cria e já move). IMAP: `CREATE` + `SUBSCRIBE`, nome em UTF-7 modificado (RFC 3501); Gmail: marcador.
- Contas POP3 avisam que não têm pastas no servidor, em vez de fingir que moveram.

## [0.8.1] - 2026-12-13

### Alterado

- **Solicitar confirmação de leitura** vem marcada por padrão no Escrever.

## [0.8.0] - 2026-12-13

### Adicionado

- **Grupos de contatos** (`/grupos`, no menu logo abaixo de Contatos): nome, contatos marcados e outros e-mails colados (até 500); **Escrever** (Para) e **Em cópia oculta** (Cco); editar e excluir com confirmação no app. No Escrever, o nome do grupo aparece como sugestão no Para, Cc e Cco e insere todos os e-mails. Grupos entram no backup (tabela `contactGroups`, banco versão 5).
- **Rascunhos locais**: o e-mail começado e não enviado é salvo sozinho (0,8 s após cada alteração e ao sair da tela) na tabela `localDrafts` e aparece em Rascunhos ("Rascunhos neste computador"), com abrir, continuar e **Descartar**; sai de Rascunhos ao enviar ou programar. Anexos não são guardados.
- **Perfil do editor** acima do editor, no Escrever: mostra o perfil de estilos em uso e permite trocar.
- **Engrenagem** de Configurações ao lado da barra de sincronização.
- Escrever aceita `?cco=` para abrir com destinatários em cópia oculta.

### Alterado

- Folha padrão do Escrever: **A4 Retrato** (antes, Livre).
- Painel: a contagem de rascunhos inclui os rascunhos locais.

### Corrigido

- E-mails enviados demoravam a aparecer em Enviados: se uma sincronização já estava em andamento, o pedido feito após o envio era ignorado e o e-mail só vinha na rodada seguinte (até 3 minutos). Agora o envio dispara uma nova rodada em seguida (gatilho `send`, outra em 10 s) e uma cópia local aparece em Enviados na hora, trocada pela do servidor quando ela chega.

## [0.7.1] - 2026-12-13

### Corrigido

- "Apagar todos" em Contatos não fazia nada no app de computador (usava `window.prompt`, que o Electron não oferece).

### Adicionado

- Seleção de contatos: caixinha em cada contato, "Selecionar todos" (ou todos os da busca) e "Apagar selecionados", com confirmação dentro do app.

## [0.7.0] - 2026-12-13

### Adicionado

- **Programar envio** no Escrever (atalhos e data/hora). Tela **Programados** (`/programados`): enviar agora, mudar horário, cancelar. O envio sai do próprio computador com o app aberto (verificação a cada 30 s; se estava fechado, sai ao abrir), até 3 tentativas com intervalo de 5 min.
- **Imprimir** em cada mensagem das listas (Entrada, Enviados, pastas) e no Escrever (respeita A4). Cabeçalho da impressão: REMETENTE, DESTINATÁRIO (nome completo dos Contatos; nas suas contas, nome de exibição ou nome do Perfil), DATA DE ENVIO (DD/MM/AAAA, dia da semana) e ASSUNTO, seguido de uma linha verde. Nome sugerido do arquivo = assunto.
- **Confirmação de leitura** (RFC 8098): opção "Solicitar confirmação de leitura" (Disposition-Notification-To e Message-ID próprio); tela **Relatório de leitura** (`/leitura`) que reconhece confirmações na Entrada pelo relatório técnico (Original-Message-ID) ou pelo assunto ("Lida:", "Read:"…). Pedidos recebidos: o app pergunta antes de enviar a confirmação.
- **Perfis de estilo** (Configurações → Estilos do editor): Corpo, Títulos 1–3, Subtítulos 1–3 e Texto destacado com fonte, tamanho, negrito/itálico/sublinhado, maiúsculas, cor, alinhamento, entre linhas, espaço antes/depois e recuos; modelos Padrão (Arial), Jurídico (Times New Roman) e Clássico (Palatino Linotype); vários perfis; entram no backup. Os estilos vão no próprio HTML enviado.
- **Fontes gratuitas** incluídas no app (licença SIL Open Font, via Fontsource): Arimo, Tinos, Crimson Pro, EB Garamond, Inter, Lato, Libre Baskerville, Lora, Merriweather, Montserrat, Open Sans, Playfair Display, PT Serif, Roboto, Source Serif 4. Padrão: Arial, Times New Roman, Palatino Linotype.
- Janela **Parágrafo** (recuo à esquerda/direita, especial primeira linha/deslocamento, espaço antes/depois, simples/1,5/duplo/pelo menos/exatamente/múltiplos, "não adicionar espaço entre parágrafos do mesmo estilo") e **réguas** horizontal (com marcadores arrastáveis) e vertical, em cm.
- **Contatos**: importar **.csv** (Google, Outlook em português, planilhas; UTF-8 ou Windows-1252), salvar destinatários no Escrever, **Apagar todos** (com confirmação).
- **Enviados** em tabela: enviado de, data, assunto e destinatário (nomes dos Contatos).
- **Som de vento** ao enviar (gerado pelo próprio app, sem arquivo de áudio; desligável).

### Alterado

- Tamanho da fonte de 8 a 40; padrão 12 e texto justificado.
- Leitura do e-mail com margens internas e quebra de linhas longas.
- Painel cumprimenta com o nome completo do Perfil.
- Instaladores na pasta local levam a versão no nome do arquivo.

### Removido

- Botão "Salvar contatos dos e-mails" (os contatos continuam sendo salvos ao enviar e um a um).

## [0.6.0] - 2026-12-13

### Adicionado

- **Editor estilo Word** no Escrever (Tiptap): abas Página Inicial (Área de Transferência com colar/recortar/copiar/pincel de formatação; Fonte com fonte, tamanho, aumentar/diminuir, maiúsculas e minúsculas, negrito, itálico, sublinhado com estilos, tachado, subscrito, sobrescrito, efeitos, realce e cor; Parágrafo com marcadores, numeração, vários níveis, recuo, classificar, mostrar ¶, alinhamento, espaçamento, sombreamento e bordas; Estilos), Inserir (tabela, imagens, link, quebra de página, linha) e Layout (folha livre, **A4 retrato ou paisagem**, quebra de página). Responsiva. O e-mail sai em HTML com estilos no próprio elemento, texto alternativo e imagens embutidas (cid).
- **Contatos** (`/contatos`): criar, editar, excluir, favoritos, busca, importar/exportar vCard (.vcf), salvar a partir dos e-mails, salvar o remetente na mensagem, salvar automaticamente quem recebe; sugestões em Para/Cc/Cco. Contatos entram no backup.
- **Assinaturas** nas Configurações: editor (com imagem), HTML (limpo de scripts e códigos ativos) ou texto; padrão e por conta; escolha no Escrever; em respostas, acima da mensagem citada.
- **Nome de exibição** por conta, usado no remetente.
- **Senha pedida uma vez só**: guardada criptografada pelo cofre do sistema (Electron safeStorage: Keychain, DPAPI ou chaveiro do Linux) em arquivo do próprio app; nunca no banco local, no backup ou na nuvem. Botão "Esquecer senha". Sem cofre seguro (Linux sem chaveiro), vale só até fechar o app.
- **Limites de navegação** no app de computador: a janela nunca sai do app; recupera-se sozinha de falhas; tela de erro com saída; soltar arquivo fora da área de anexos não troca a página.

## [0.5.0] - 2026-12-13

### Adicionado

- Sincronização das **pastas e marcadores do usuário** (até 60 por conta; no Gmail, cada marcador). Aparecem no menu lateral, abaixo de cada conta, em `/pasta/:conta/:pasta`. "Importante" e "Com estrela" do Gmail ficam de fora (repetem mensagens).
- Botão **Imprimir** na mensagem (cabeçalho com De, Para, Cc, Data, Anexos; imprimir ou salvar como PDF).
- Ajuda de **senha de app** no formulário e no pedido de senha (passo a passo e link para Google, Yahoo e iCloud), manual [docs/SENHA-DE-APP.md](docs/SENHA-DE-APP.md) e seção no manual do app. Senhas de app do Google coladas com espaços são aceitas.

### Removido

- **Modo PWA** (instalar pelo navegador e Service Worker). O MARANDU MAIL é só app de computador; um `sw.js` de limpeza remove o antigo de quem tinha instalado.
- No navegador, o endereço do app mostra a página de download (com opção de salvar backup dos dados antigos).
- Entrada com Google pelo navegador (ID do cliente do Google) saiu das telas; o Gmail conecta por IMAP com senha de app.

### Corrigido

- Instaladores do macOS: Apple Silicon e Intel gerados em tarefas separadas (antes, a geração conjunta falhava).

### Adicionado

- **App de computador** (Electron) para Windows, macOS e Linux, no mesmo modelo do Lex Calendário: instaladores publicados no GitHub Releases pelo workflow `release.yml`.
- Pacote `@marandu/mail-protocols`: clientes IMAP, POP3 e SMTP próprios (TLS e STARTTLS obrigatórios), configuração automática (provedores conhecidos, autoconfig do domínio, base do Thunderbird, MX e palpite) e serviço de sincronização incremental por UID.
- Contas **IMAP/POP3 + SMTP**: configuração automática ou manual. A senha fica só na memória e é pedida a cada abertura; nunca vai para o banco local, para o backup nem para os registros.
- O backup passa a levar os servidores das contas (sem senha).
- No app web, a tela Contas indica o download do app de computador para conectar qualquer e-mail.

### Adicionado

- **Entrar com o Gmail** pela página oficial do Google (Google Identity Services). Token só em memória; aviso "Entrar" no topo quando expira; remover a conta revoga o acesso.
- Campo **ID do cliente do Google** (Contas e Configurações → Contas do Google), variável `GOOGLE_CLIENT_ID` na publicação e guia [docs/CONECTAR-GMAIL.md](docs/CONECTAR-GMAIL.md).
- Adaptador do Gmail: pastas, sincronização inicial e incremental (histórico), leitura completa, anexos, imagens embutidas, marcar lida/não lida, favoritar, arquivar, excluir, spam e envio.
- Leitura de mensagens em iframe isolado e sem scripts, com imagens externas bloqueadas até o usuário liberar.
- **Escrever**: botão no menu, nova mensagem, responder, responder a todos, encaminhar, Cc/Cco e anexos (até 24 MB).
- Configurações → **Diretórios** (pasta de arquivos e pasta de backups) e **backup automático** diário ou semanal (mantém os 10 mais recentes).
- Mais capturas de tela no README (com dados de exemplo).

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
