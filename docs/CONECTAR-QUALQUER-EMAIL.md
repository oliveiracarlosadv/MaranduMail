# Conectar qualquer e-mail (app de computador)

O app de computador do MARANDU MAIL fala direto com o servidor do seu e-mail pelos protocolos
**IMAP**, **POP3** e **SMTP**, como o Lex Calendário faz para enviar mensagens. Não há servidor
do MARANDU no meio e não é preciso criar nada no Google Cloud.

## 1. Instale

Baixe em [Releases](https://github.com/oliveiracarlosadv/MaranduMail/releases/latest):

| Sistema                   | Arquivo                                         |
| ------------------------- | ----------------------------------------------- |
| Windows                   | `MaranduMail-Instalador-Windows.exe`            |
| macOS (Apple M1/M2/M3/M4) | `MaranduMail-Instalador-macOS-AppleSilicon.pkg` |
| macOS (Intel)             | `MaranduMail-Instalador-macOS-Intel.pkg`        |
| Linux (Ubuntu/Debian)     | `MaranduMail-Instalador-Linux.deb`              |

Os instaladores ainda não têm assinatura digital:

- **Windows:** na tela azul, clique em _Mais informações → Executar assim mesmo_.
- **macOS:** clique com o botão direito no `.pkg` e escolha _Abrir_.

## 2. Conecte a conta

1. Abra **Contas**.
2. Digite o e-mail e clique em **Configurar automaticamente**. O app procura os servidores nesta ordem:
   lista de provedores conhecidos → configuração publicada pelo seu provedor → base pública do
   Thunderbird → hospedagem do domínio (registro MX) → palpite (`imap.` / `smtp.` + domínio).
3. Se preferir, clique em **Configurar manualmente** e informe:
   - **Recebimento:** IMAP (recomendado) ou POP3, servidor, porta, segurança (SSL/TLS ou STARTTLS) e usuário;
   - **Envio (SMTP):** servidor, porta, segurança e usuário.
4. Digite a senha e clique em **Conectar**. O app confere o recebimento e o envio antes de salvar.

## A senha é pedida uma vez só

- Depois de conectar, a senha fica guardada **criptografada pelo cofre do sistema**: Keychain no macOS, proteção de dados do Windows (DPAPI) ou chaveiro do Linux. Só o seu usuário, neste computador, consegue abri-la.
- Ela **não** vai para o banco de dados do app, para o backup, para a nuvem nem para registros.
- Ao abrir o app, as contas entram sozinhas. A senha só é pedida de novo se o provedor recusá-la (por exemplo, se você trocou a senha).
- Para apagar a senha guardada: **Contas → Esquecer senha**. Remover a conta também apaga a senha.
- No Linux sem chaveiro (gnome-keyring/KWallet), não há cofre seguro: a senha vale só até fechar o app.

## Senha de app

Alguns provedores não aceitam a senha normal em programas de e-mail:

| Provedor                  | O que fazer                                                                                  |
| ------------------------- | -------------------------------------------------------------------------------------------- |
| Gmail / Google Workspace  | Ative a verificação em duas etapas e crie uma **senha de app** na Conta do Google.           |
| Yahoo                     | Crie uma **senha de app** em Segurança da conta.                                             |
| iCloud                    | Crie uma **senha específica de app** em account.apple.com.                                   |
| Outlook / Hotmail pessoal | A Microsoft bloqueou a entrada por senha; a entrada com a Microsoft está em desenvolvimento. |

## Servidores comuns

| Provedor | IMAP                        | SMTP                          |
| -------- | --------------------------- | ----------------------------- |
| Gmail    | imap.gmail.com:993 SSL      | smtp.gmail.com:465 SSL        |
| Yahoo    | imap.mail.yahoo.com:993 SSL | smtp.mail.yahoo.com:465 SSL   |
| iCloud   | imap.mail.me.com:993 SSL    | smtp.mail.me.com:587 STARTTLS |
| UOL      | imap.uol.com.br:993 SSL     | smtps.uol.com.br:587 STARTTLS |
| Zoho     | imap.zoho.com:993 SSL       | smtp.zoho.com:465 SSL         |

## IMAP ou POP3?

- **IMAP** (recomendado): pastas, lidas e favoritas ficam iguais no servidor e em outros aparelhos; o enviado é guardado em Enviados.
- **POP3**: só a caixa de entrada; lidas e favoritas ficam só neste computador; excluir apaga do servidor.

## Segurança

- Só conexões criptografadas (SSL/TLS ou STARTTLS, TLS 1.2 ou superior). Certificado inválido bloqueia a conexão.
- Só portas de e-mail (110, 143, 465, 587, 993, 995 e algumas alternativas).
- A ponte entre a tela e os protocolos é interna ao app: nada fica escutando na rede.
