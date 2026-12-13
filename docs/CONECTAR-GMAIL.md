# Como conectar o Gmail (ID do cliente do Google)

O Google só deixa um aplicativo ler e enviar e-mails do Gmail se ele estiver cadastrado no
**Google Cloud**, com um **ID do cliente OAuth**. Esse cadastro é gratuito e leva uns 10 minutos.
O ID **não é senha**: é um código público, que identifica o app para o Google.

> Quem só usa o app publicado pelo projeto não precisa fazer nada disto quando o dono do projeto
> já tiver configurado o ID na publicação (variável `GOOGLE_CLIENT_ID`, veja o fim desta página).

## 1. Criar o projeto

1. Abra <https://console.cloud.google.com/> e entre com sua conta Google.
2. No topo, clique no seletor de projetos → **Novo projeto** → nome `MARANDU MAIL` → **Criar**.

## 2. Ativar a API do Gmail

1. Menu ☰ → **APIs e serviços** → **Biblioteca**.
2. Procure **Gmail API** → **Ativar**.

## 3. Tela de consentimento (o que aparece ao entrar)

1. Menu ☰ → **APIs e serviços** → **Tela de consentimento OAuth** (ou **Google Auth Platform**).
2. Tipo de usuário: **Externo** → **Criar**.
3. Nome do app: `MARANDU MAIL`; e-mail de suporte: o seu; e-mail do desenvolvedor: o seu.
4. Em **Escopos** (Acesso a dados), adicione:
   - `https://www.googleapis.com/auth/gmail.modify` (ler e organizar e-mails)
   - `https://www.googleapis.com/auth/gmail.send` (enviar e-mails)
5. Em **Usuários de teste** (Público-alvo), adicione **o seu Gmail** e o de quem mais for usar
   (até 100 pessoas).
6. Salve. Deixe o app em modo **Teste**.

> No modo Teste, o Google mostra o aviso “O Google não verificou este app”. Clique em
> **Continuar**: o app é seu. Para liberar a qualquer pessoa sem esse aviso, o Google exige uma
> verificação de segurança paga (por usar escopos do Gmail). Para uso próprio e da equipe, o modo
> Teste basta. No modo Teste, o Google pede para entrar de novo a cada 7 dias.

## 4. Criar o ID do cliente

1. Menu ☰ → **APIs e serviços** → **Credenciais** → **Criar credenciais** → **ID do cliente OAuth**.
2. Tipo de aplicativo: **Aplicativo da Web**. Nome: `MARANDU MAIL`.
3. Em **Origens JavaScript autorizadas**, adicione:
   - `https://oliveiracarlosadv.github.io` (o app publicado)
   - `http://localhost:5173` (só se for rodar o código no computador)
4. Não precisa preencher “URIs de redirecionamento”.
5. **Criar**. Copie o **ID do cliente** (termina em `.apps.googleusercontent.com`).
   Não use a “Chave secreta do cliente”: o MARANDU MAIL não precisa dela e ela não deve ser
   colocada em lugar nenhum do app.

## 5. Colar no MARANDU MAIL

1. Abra o app → **Contas** (ou **Configurações → Contas do Google**).
2. Cole o ID no campo **ID do cliente do Google** → **Salvar**.
3. Clique em **Entrar com Google**, escolha a conta e marque **todas** as permissões.
4. Pronto: os e-mails começam a aparecer na Caixa de entrada.

## Como funciona o acesso

- A entrada acontece na página oficial do Google. O MARANDU MAIL nunca vê a sua senha.
- O Google libera o acesso por cerca de **1 hora** de cada vez. O token fica só na memória do
  navegador e nunca é gravado. Quando expira (ou ao reabrir o app), aparece no topo o aviso
  **Entrar**: um clique e, normalmente, sem digitar senha.
- Remover a conta em **Contas** revoga o acesso no Google.

## Para o dono do repositório: ID fixo na publicação

Para que quem abre o app publicado não precise colar o ID:

1. No GitHub: **Settings → Secrets and variables → Actions → Variables → New repository variable**.
2. Nome `GOOGLE_CLIENT_ID`, valor: o ID do cliente.
3. Rode de novo o workflow **Publicar no GitHub Pages**.

Os usuários adicionados como “Usuários de teste” (passo 3) poderão entrar. Para abrir a todos,
é preciso publicar o app e passar pela verificação do Google.

## Problemas comuns

| Mensagem                                                            | O que fazer                                                                                              |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| “O ID do cliente do Google está errado ou não aceita este endereço” | Confira o ID e se a origem `https://oliveiracarlosadv.github.io` está nas Origens JavaScript autorizadas |
| `Erro 403: access_denied`                                           | Seu Gmail não está em **Usuários de teste**                                                              |
| “O navegador bloqueou a janela do Google”                           | Permita pop-ups para o site e clique de novo                                                             |
| “É preciso marcar todas as permissões”                              | Entre de novo e marque ler/organizar e enviar                                                            |
