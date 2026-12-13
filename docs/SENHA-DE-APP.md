# Manual: “O provedor pede uma senha de app em vez da senha normal”

Se o MARANDU MAIL mostrou esta mensagem ao conectar o seu e-mail, **não há nada errado com o
app nem com a sua senha**. O seu provedor (Gmail, Yahoo, iCloud…) não aceita a senha normal
em programas de e-mail. Ele exige uma **senha de app**.

## O que é uma senha de app

- É uma senha extra, de 16 caracteres, que o próprio provedor cria **só para um programa**.
- Ela **não substitui** a sua senha normal: você continua entrando no site com a senha de sempre.
- Pode ser apagada a qualquer momento na sua conta, e o programa perde o acesso na hora.
- O MARANDU MAIL pede essa senha **uma vez só** e a guarda criptografada pelo cofre do computador (nunca no backup nem na nuvem).

## Gmail e Google Workspace

> Pré-requisito: a **Verificação em duas etapas** precisa estar ativada. Sem ela, a página de
> senhas de app não aparece.

1. Abra **https://myaccount.google.com/signinoptions/twosv** e ative a **Verificação em duas etapas**
   (se ainda não estiver ativa). Siga as instruções do Google (celular, app ou chave).
2. Abra **https://myaccount.google.com/apppasswords**.
3. Em **Nome do app**, escreva `MARANDU MAIL` e clique em **Criar**.
4. Aparece uma senha de 16 letras em 4 blocos (ex.: `abcd efgh ijkl mnop`). **Copie**.
5. No MARANDU MAIL, cole no campo **Senha** e clique em **Conectar**. Os espaços podem ficar:
   o app tira sozinho.
6. Clique em **Concluído** no Google. A senha não será mostrada de novo (se perder, crie outra).

**“A configuração que você está procurando não está disponível para sua conta”**

- A verificação em duas etapas não está ativa (volte ao passo 1); ou
- é uma conta de **trabalho ou escola** (Google Workspace) cujo administrador bloqueou as senhas
  de app: peça ao administrador; ou
- a conta está no **Programa de Proteção Avançada**, que não permite senhas de app.

## Yahoo

1. Entre em **https://login.yahoo.com/account/security**.
2. Clique em **Gerar senha de app** (ou **Gerenciar senhas de app**).
3. Escreva `MARANDU MAIL`, clique em **Gerar senha** e copie.
4. Cole no campo **Senha** do MARANDU MAIL e clique em **Conectar**.

## iCloud (Apple)

> Pré-requisito: autenticação de dois fatores ativada no Apple ID (é o padrão).

1. Entre em **https://account.apple.com** com o seu Apple ID.
2. Abra **Iniciar sessão e segurança → Senhas específicas de app** e clique em **+**.
3. Escreva `MARANDU MAIL`, confirme e copie a senha.
4. Cole no campo **Senha** do MARANDU MAIL e clique em **Conectar**.
5. Usuário: o seu endereço `@icloud.com` (o app já preenche).

## Outlook.com, Hotmail e Live (contas pessoais da Microsoft)

A Microsoft **desligou** a entrada por senha (inclusive senha de app) em programas de e-mail para
contas pessoais. A entrada com a conta Microsoft ainda está **em desenvolvimento** no MARANDU MAIL.

## Outros provedores

Procure por **“senha de app”**, **“senha de aplicativo”** ou **“app password”** nas
configurações de segurança da sua conta. Se o provedor não tiver essa opção, confira:

- se o **acesso IMAP/POP** está ligado nas configurações do webmail;
- se o **usuário** é o endereço completo (em **Configurar manualmente → Usuário**);
- servidor, porta e segurança, com o suporte do provedor.

## Ainda não funciona?

| Mensagem no app                         | O que fazer                                                                                |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| “senha de app”                          | Siga este manual. Confira se colou a senha **de app**, não a normal.                       |
| “Usuário ou senha incorretos”           | Crie uma senha de app nova e cole de novo, sem espaço extra no começo ou no fim.           |
| “Servidor não encontrado”               | Confira o endereço do servidor em **Configurar manualmente**.                              |
| “certificado de segurança não é válido” | O servidor tem certificado inválido; por segurança o app não conecta. Fale com o provedor. |
