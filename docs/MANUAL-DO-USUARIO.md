# Manual do usuário — MARANDU MAIL 0.1.0

> Este manual descreve somente o que já funciona. O que ainda está em desenvolvimento aparece como **FUTURA IMPLEMENTAÇÃO**. O mesmo conteúdo está dentro do app, no menu **Manual**.

## Sumário

- [Primeiros passos](#primeiros-passos)
- [Painel](#painel)
- [Caixa de entrada e pastas](#caixa-de-entrada-e-pastas)
- [Contas](#contas)
- [Sincronização](#sincronização)
- [Perfil](#perfil)
- [IA de escrita](#ia-de-escrita-gratuita-e-local)
- [Escrever (editor estilo Word)](#escrever-editor-estilo-word)
- [Contatos](#contatos)
- [Grupos de contatos](#grupos-de-contatos)
- [Rascunhos](#rascunhos)
- [Assinatura de e-mail](#assinatura-de-e-mail)
- [Backup e pastas](#backup-e-pastas)
- [Instalar o app](#instalar-o-app)
- [Sem internet](#sem-internet)
- [Privacidade](#privacidade)
- [Problemas comuns](#problemas-comuns)

## Primeiros passos

- O MARANDU MAIL funciona no navegador, sem servidor próprio: seus dados ficam no seu aparelho.
- Na primeira vez, uma **apresentação** mostra o que é o app, como funciona, onde ficam as configurações e como instalá-lo. Para revê-la: **Configurações → Sobre → Rever a apresentação**.
- O app sempre abre na **Caixa de entrada**.
- O menu lateral leva ao Painel, às pastas, às Contas, às Configurações, ao Manual e ao Sobre. No celular, toque em ☰.

## Painel

Resumo com cartões clicáveis: não lidas, favoritos, rascunhos, spam e contas. O quadro **Sincronização** mostra a barra de contagem e o botão **Sincronizar agora**. Os atalhos levam direto a Perfil, Aparência, IA de escrita, Backup, Instalar o app e Manual.

## Caixa de entrada e pastas

“Entrada (todas as contas)” é a caixa unificada. A bolinha colorida indica a conta. Pastas: Favoritos, Enviados, Rascunhos, Arquivados, Spam e Lixeira. Não lidas aparecem em negrito; o clipe indica anexo e a estrela, favorita.

Clique numa mensagem para abri-la. Na mensagem aberta: Responder, Responder a todos, Encaminhar, Arquivar, Excluir, Spam, Marcar como não lida, Favoritar e **Mover para…**.

**Mover para pastas:** na mensagem aberta, botão “Mover para…”; nas listas, o ícone de pasta ao lado da impressora. Escolha a pasta ou clique em “Nova pasta…”, dê o nome e “Criar e mover”. A mudança é feita no servidor (aparece igual no webmail e no celular).

**Criar pasta:** no menu, em Contas, clique no ícone de pasta com “+” ao lado do e-mail da conta, digite o nome e “Criar”. No Gmail, a pasta vira um marcador. Contas POP3 não têm pastas no servidor: para usar pastas, conecte a conta por IMAP.

## Contas

**Qualquer e-mail (app de computador):** baixe o app para Windows, macOS ou Linux em [Releases](https://github.com/oliveiracarlosadv/MaranduMail/releases/latest). Em **Contas**, digite o e-mail e clique em **Configurar automaticamente** (ou **Configurar manualmente**), digite a senha e clique em **Conectar**. A senha não fica guardada: ao abrir o app de novo, aparece o aviso **Digite a senha**. Guia completo: [Conectar qualquer e-mail](CONECTAR-QUALQUER-EMAIL.md).

Em **Contas conectadas** você vê o estado de cada conta, define a conta padrão e remove contas deste navegador (as mensagens continuam no provedor).

**Gmail no navegador:** clique em **Entrar com Google** (na primeira vez, cole o ID do cliente do Google; veja [Como conectar o Gmail](CONECTAR-GMAIL.md)).

Entrar com Outlook / Microsoft 365: **FUTURA IMPLEMENTAÇÃO**.

## Sincronização

- **Caixa de entrada inteira:** cada sincronização traz a Caixa de entrada; depois dos e-mails mais novos, o app busca os mais antigos em lotes de 500, um atrás do outro, até baixar todos.
- **Outras pastas** (Enviados, Lixeira, Arquivados, suas pastas…) sincronizam **quando você as abre**, e enquanto ficam abertas. Assim a sincronização é rápida.
- A lista mostra 200 e-mails por vez; no fim dela, **Mostrar mais antigos** traz os seguintes.
- Verifica e-mails novos **a cada 3 minutos** (padrão). Mude em **Configurações → Sincronização** (1 a 60 minutos).
- A barra no topo mostra quanto falta. **Sincronizar agora** verifica na hora e reinicia a contagem. A **engrenagem** ao lado abre as Configurações.
- Também verifica quando a internet volta e quando você volta para a janela do app.
- Com o app fechado não há verificação (limite dos navegadores). Ao abrir, sincroniza imediatamente.

## Perfil

**Configurações → Perfil**: nome, descrição e imagem (iniciais, ícone com cor, ou foto PNG/JPEG/WebP de até 10 MB, recortada em quadrado e reduzida).

## IA de escrita (gratuita e local)

**Configurações → IA de escrita**:

- **IA do navegador (Chrome):** usa o Gemini Nano do Google Chrome para computador; o Chrome baixa o modelo no primeiro uso, se o computador atender aos requisitos.
- **Ollama no computador:** instale o Ollama, rode `ollama pull llama3.2`, permita este site com `OLLAMA_ORIGINS` e clique em “Buscar modelos”.

Use “Revisar texto de teste” para conferir. O texto não sai do seu computador.

Revisão e escrita dentro do editor de e-mails: **FUTURA IMPLEMENTAÇÃO** (Etapa 4).

## Escrever (editor estilo Word)

A tela **Escrever** tem uma faixa de opções como a do Word:

- **Página Inicial:** colar, recortar, copiar e pincel de formatação; fonte, tamanho, aumentar/diminuir, maiúsculas e minúsculas, negrito, itálico, sublinhado (simples, duplo, pontilhado…), tachado, subscrito, sobrescrito, efeitos, realce e cor; marcadores, numeração, vários níveis (Tab desce um nível), recuo, classificar, mostrar ¶, alinhamento, espaçamento, sombreamento e bordas; estilos (Normal, Sem Espaçamento, Título 1 a 3, Citação).
- **Inserir:** tabela, imagens, link, quebra de página e linha.
- **Layout:** folha **A4 Retrato** (padrão), **A4 Paisagem** ou **Livre** (largura do e-mail) e **Quebra de Página** (Ctrl+Enter). Em A4, linhas cinza mostram o fim de cada folha e, ao imprimir, o e-mail usa papel A4 na orientação escolhida.

Acima do editor, **Perfil do editor** mostra qual perfil de estilos está em uso (fontes, tamanhos e parágrafos); com mais de um perfil, troque ali mesmo. **Editar perfis** abre Configurações → Estilos do editor.

O e-mail sai formatado, com versão em texto simples, e as imagens coladas vão dentro dele.

## Contatos

Na aba **Contatos**: salve nome, e-mail, telefone, empresa e observações; busque, marque favoritos, edite e exclua. **Importar (.vcf ou .csv)** traz contatos do Google Contatos, Outlook, celular ou planilha; **Exportar (.vcf)** leva para eles; para apagar, marque um ou mais contatos (ou **Selecionar todos**) e use **Apagar selecionados**. Quem recebe seus e-mails é salvo automaticamente; no Escrever, endereços novos aparecem abaixo do Para para salvar; na mensagem aberta, **+ Salvar contato**. Ao digitar em Para, Cc ou Cco, os contatos aparecem como sugestão.

## Grupos de contatos

Logo abaixo de **Contatos**, no menu, fica **Grupos de contatos**. Clique em **Novo grupo**, dê um nome (por exemplo, Clientes), marque os contatos (ou **Marcar todos**) e, se quiser, cole outros e-mails. Cada grupo tem:

- **Escrever:** abre o Escrever com todos no **Para**.
- **Em cópia oculta:** coloca todos no **Cco**, para que ninguém veja o e-mail dos outros.
- **Editar** e **Excluir** (só o grupo é apagado; contatos e e-mails continuam).

No Escrever, digite o nome do grupo no Para, Cc ou Cco e escolha a sugestão marcada como **grupo**: todos os e-mails entram de uma vez. Os grupos entram no backup.

## Rascunhos

O e-mail que você começa e não envia fica salvo sozinho em **Rascunhos**, poucos segundos depois de cada alteração e ao sair da tela (aparece "Rascunho salvo às…"). Clique no rascunho para continuar; **Descartar** apaga. Ao enviar ou programar, ele sai de Rascunhos e o e-mail enviado aparece em **Enviados** na hora. Os rascunhos ficam neste computador; os **anexos não são guardados** e precisam ser anexados de novo.

### Estilos, fontes, parágrafo e régua

Em **Configurações → Estilos do editor**, salve o seu perfil (Títulos 1–3, Subtítulos 1–3, Texto destacado e Corpo), com fonte, tamanho, alinhamento, espaçamento e recuos. Modelos prontos: Padrão (Arial), Jurídico (Times New Roman) e Clássico (Georgia). Fontes: só as que o Gmail tem (Arial, Times New Roman, Georgia, Garamond, Verdana, Tahoma, Trebuchet MS, Arial Narrow, Arial Black, Comic Sans MS e Courier New). Títulos, subtítulos e destaque usam a fonte do Corpo e nunca ficam menores que ele; linhas em branco seguidas viram uma só. Ao enviar com anexo, uma barra mostra de 0 a 100% o que já saiu para o servidor (100% quando ele confirma o recebimento). Na folha A4 a quebra de página é automática: ao chegar à margem de baixo, o texto continua no topo da folha seguinte. Tamanho de 8 a 40, padrão 12, justificado. A setinha do grupo **Parágrafo** abre recuos, primeira linha/deslocamento e espaçamentos; as réguas (em cm) ficam em cima e na lateral, com marcadores arrastáveis.

### Programar, imprimir e confirmação de leitura

**Programar** marca dia e hora; o e-mail fica em **Programados** e sai com o app aberto. **Imprimir** está na mensagem, nas listas e no Escrever; o cabeçalho traz remetente, destinatário, data de envio e assunto, e o PDF recebe o nome do assunto. **Solicitar confirmação de leitura** vem marcada por padrão (desmarque se não quiser pedir o aviso); acompanhe em **Relatório de leitura** (depende do programa de quem recebe: nem todos enviam).

## Assinatura de e-mail

Em **Configurações → Assinaturas**, crie assinaturas de três jeitos: **Editor** (texto formatado e imagem), **HTML** (código colado, limpo de scripts por segurança) ou **Texto simples**. Escolha a **padrão** e, se quiser, uma para cada conta. No Escrever, ela aparece abaixo do texto e pode ser trocada antes de enviar; em respostas e encaminhamentos, vai acima da mensagem citada.

## Backup e pastas

- **Escolher pasta** (Chrome e Edge no computador): onde salvar backups e documentos gerados. Nos outros navegadores, vão para Downloads.
- **Fazer backup agora:** salva perfil, configurações e lista de contas num arquivo `.json`, sem senhas, tokens nem mensagens.
- **Restaurar backup:** lê esse arquivo. Depois, entre de novo nas contas.

## Instalar o app

**Configurações → Instalar o app**: botão de instalação (Chrome, Edge, Android) ou passo a passo (Safari no iPhone/iPad e no Mac). Instalado, abre em janela própria e funciona sem internet.

## Sem internet

O app abre normalmente e mostra “Sem conexão”. Mensagens já sincronizadas continuam disponíveis. E-mails novos só chegam com internet.

Escrever offline e enviar quando voltar a conexão: **FUTURA IMPLEMENTAÇÃO** (Etapa 7).

## Privacidade

Não há servidor do MARANDU MAIL. Para apagar tudo: **Configurações → Privacidade e dados**. Não pode ser desfeito; faça backup antes, se quiser.

## Problemas comuns

Ver [TROUBLESHOOTING.md](TROUBLESHOOTING.md).
