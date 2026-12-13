# Provedores de e-mail

> **FUTURA IMPLEMENTAÇÃO (Etapa 2).** Os adaptadores ainda não existem. Este guia já descreve o que será preciso configurar, para que as credenciais possam ser criadas com antecedência.

## Por que só Gmail e Outlook

O app roda inteiro no navegador. Navegadores só fazem requisições HTTPS: não abrem conexões IMAP (porta 993) nem SMTP (465/587). Gmail e Microsoft oferecem APIs HTTPS oficiais; outros provedores exigiriam um servidor intermediário, o que contraria a decisão de não ter servidor ([ADR 0002](decisions/0002-web-app-sem-servidor.md)). Um conector IMAP opcional está no [roteiro](ROADMAP.md) como possibilidade.

## Gmail (Google Cloud)

1. Em https://console.cloud.google.com crie um projeto e ative a **Gmail API**.
2. **Tela de consentimento OAuth**: tipo _Externo_ (ou _Interno_ para Google Workspace). Adicione os escopos `gmail.modify` e `gmail.send`.
3. **Credenciais → ID do cliente OAuth → Aplicativo da Web**. Em “Origens JavaScript autorizadas”, coloque o endereço do app (ex.: `https://oliveiracarlosadv.github.io` e `http://localhost:5173`).
4. Copie o **ID do cliente** para `VITE_GOOGLE_CLIENT_ID` (não é segredo).

**Atenção:** `gmail.modify` é um escopo _restrito_. Enquanto o app não passar pela verificação do Google (que inclui auditoria de segurança paga, CASA), ele funciona em modo de teste para até **100 usuários de teste** cadastrados, e o Google mostra o aviso de app não verificado. Contas Workspace com app _Interno_ não têm esse limite.

## Outlook / Microsoft 365 (Microsoft Entra)

1. Em https://entra.microsoft.com → **Registros de aplicativo → Novo registro**.
2. Tipos de conta: _contas em qualquer diretório organizacional e contas Microsoft pessoais_.
3. Plataforma **Aplicativo de página única (SPA)** com o URI de redirecionamento do app.
4. Permissões delegadas do Microsoft Graph: `Mail.ReadWrite`, `Mail.Send`, `User.Read`, `offline_access`.
5. Copie o **ID do aplicativo (cliente)** para `VITE_MICROSOFT_CLIENT_ID`.

Alguns locatários corporativos bloqueiam o consentimento do usuário; nesse caso o administrador precisa aprovar o app.

## Tokens

Os tokens ficarão só na memória dos adaptadores. Ao fechar o app, a conta pede login de novo (o Google e a Microsoft costumam renovar sem pedir senha se a sessão no navegador estiver ativa).
