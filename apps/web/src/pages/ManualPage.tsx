import { Badge } from '@marandu/ui';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

const TOPICS = [
  ['comecar', 'Primeiros passos'],
  ['painel', 'Painel'],
  ['caixa', 'Caixa de entrada'],
  ['contas', 'Contas'],
  ['senha-de-app', 'Senha de app'],
  ['sincronizacao', 'Sincronização'],
  ['perfil', 'Perfil'],
  ['ia', 'IA de escrita'],
  ['assinatura', 'Assinatura'],
  ['backup', 'Backup e pastas'],
  ['instalar', 'Instalar e atualizar'],
  ['offline', 'Sem internet'],
  ['privacidade', 'Privacidade'],
  ['problemas', 'Problemas comuns'],
] as const;

function Topic({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 space-y-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="space-y-2 text-sm leading-relaxed [&_li]:ml-5 [&_li]:list-disc">
        {children}
      </div>
    </section>
  );
}

const Future = () => <Badge variant="warning">FUTURA IMPLEMENTAÇÃO</Badge>;

/** Manual de utilização dentro do app. Mantido em sincronia com docs/MANUAL-DO-USUARIO.md. */
export function ManualPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 p-4 sm:p-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Manual do MARANDU MAIL</h1>
        <p className="text-sm text-muted-foreground">
          Versão {__APP_VERSION__}. Este manual descreve somente o que já funciona; o que ainda está
          em desenvolvimento aparece marcado.
        </p>
        <nav aria-label="Tópicos do manual" className="flex flex-wrap gap-2 pt-2">
          {TOPICS.map(([id, label]) => (
            <Link
              key={id}
              to={`#${id}`}
              className="rounded-full border border-border px-3 py-1 text-xs hover:border-primary/40 hover:bg-accent"
            >
              {label}
            </Link>
          ))}
        </nav>
      </header>

      <Topic id="comecar" title="Primeiros passos">
        <p>
          O MARANDU MAIL é um cliente de e-mail para Windows, macOS e Linux, sem servidor próprio:
          seus dados ficam no seu computador.
        </p>
        <ul>
          <li>
            O app sempre abre na <strong>Caixa de entrada</strong>.
          </li>
          <li>
            Use o menu lateral para ir ao <strong>Painel</strong>, às pastas, às{' '}
            <strong>Contas</strong>, às <strong>Configurações</strong> e a este manual. No celular,
            toque no botão de menu (☰).
          </li>
          <li>
            Comece pelas{' '}
            <Link className="text-primary underline" to="/configuracoes#perfil">
              Configurações → Perfil
            </Link>{' '}
            para colocar seu nome e sua foto.
          </li>
        </ul>
      </Topic>

      <Topic id="painel" title="Painel">
        <p>
          Resumo de tudo, com cartões clicáveis: não lidas, favoritos, rascunhos, spam e contas.
          Clique em um cartão para abrir o item.
        </p>
        <p>
          O quadro <strong>Sincronização</strong> mostra a barra de contagem até a próxima
          verificação e o botão <strong>Sincronizar agora</strong>.
        </p>
      </Topic>

      <Topic id="caixa" title="Caixa de entrada e pastas">
        <p>
          “Entrada (todas as contas)” é a caixa unificada: reúne as mensagens de todas as contas
          conectadas. A bolinha colorida indica a conta de origem.
        </p>
        <p>
          Pastas disponíveis: Favoritos, Enviados, Rascunhos, Arquivados, Spam e Lixeira. Mensagens
          não lidas aparecem em negrito; o clipe indica anexo e a estrela, favorita.
        </p>
        <p>
          Clique numa mensagem para abri-la. Imagens externas ficam bloqueadas até você clicar em
          “Mostrar imagens” (protege contra rastreamento). Na mensagem aberta há os botões
          Responder, Responder a todos, Encaminhar, Arquivar, Excluir, Spam, Marcar como não lida e
          Favoritar. Anexos são baixados para a pasta de Arquivos (Configurações → Diretórios).
        </p>
        <p>
          <strong>Escrever:</strong> botão no topo do menu. Escolha a conta em “De”, preencha Para
          (separe vários endereços por vírgula), Assunto e a mensagem, anexe arquivos se quiser e
          clique em Enviar.
        </p>
        <p>
          Pesquisa: <Future /> (Etapa 3).
        </p>
      </Topic>

      <Topic id="contas" title="Contas">
        <p>
          Na tela{' '}
          <Link className="text-primary underline" to="/contas">
            Contas
          </Link>{' '}
          você vê cada conta, o estado da sincronização, define a conta padrão e remove contas deste
          computador.
        </p>
        <p>
          <strong>Adicionar e-mail:</strong> digite o e-mail e clique em “Configurar
          automaticamente” (ou “Configurar manualmente” para informar servidor, porta e segurança),
          digite a senha e clique em “Conectar”. A senha não fica guardada: ao abrir o app de novo,
          aparece o aviso “Digite a senha”. Gmail, Yahoo e iCloud pedem uma senha de app.
        </p>
        <p>
          Outlook.com e Hotmail pessoais: a Microsoft bloqueou a entrada por senha em programas de
          e-mail; a entrada com a conta Microsoft é <Future />.
        </p>
      </Topic>

      <Topic id="senha-de-app" title="Senha de app">
        <p>
          Se aparecer <strong>“O provedor pede uma senha de app em vez da senha normal”</strong>,
          não há nada errado com o app nem com a sua senha: Gmail, Yahoo e iCloud não aceitam a
          senha normal em programas de e-mail. Crie uma <strong>senha de app</strong> (uma senha
          extra só para o MARANDU MAIL, que você pode apagar quando quiser) e cole no campo Senha.
        </p>
        <p>
          <strong>Gmail:</strong>
        </p>
        <ol className="ml-5 list-decimal space-y-1">
          <li>
            Ative a Verificação em duas etapas:{' '}
            <a
              className="text-primary underline"
              href="https://myaccount.google.com/signinoptions/twosv"
              target="_blank"
              rel="noopener noreferrer"
            >
              myaccount.google.com/signinoptions/twosv
            </a>
            .
          </li>
          <li>
            Abra{' '}
            <a
              className="text-primary underline"
              href="https://myaccount.google.com/apppasswords"
              target="_blank"
              rel="noopener noreferrer"
            >
              myaccount.google.com/apppasswords
            </a>
            , escreva “MARANDU MAIL” e clique em Criar.
          </li>
          <li>Copie a senha de 16 letras e cole no campo Senha (os espaços podem ficar).</li>
        </ol>
        <p>
          Se o Google disser que a configuração “não está disponível”, a verificação em duas etapas
          está desligada, ou a conta é de trabalho/escola e o administrador bloqueou as senhas de
          app.
        </p>
        <p>
          <strong>Yahoo:</strong> Segurança da conta (
          <a
            className="text-primary underline"
            href="https://login.yahoo.com/account/security"
            target="_blank"
            rel="noopener noreferrer"
          >
            login.yahoo.com/account/security
          </a>
          ) → Gerar senha de app. <strong>iCloud:</strong>{' '}
          <a
            className="text-primary underline"
            href="https://account.apple.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            account.apple.com
          </a>{' '}
          → Iniciar sessão e segurança → Senhas específicas de app.
        </p>
        <p>
          <strong>Outlook/Hotmail pessoal:</strong> a Microsoft desligou a entrada por senha em
          programas de e-mail; a entrada com a conta Microsoft é <Future />. Manual completo:{' '}
          <a
            className="text-primary underline"
            href="https://github.com/oliveiracarlosadv/MaranduMail/blob/main/docs/SENHA-DE-APP.md"
            target="_blank"
            rel="noopener noreferrer"
          >
            docs/SENHA-DE-APP.md
          </a>
          .
        </p>
      </Topic>

      <Topic id="sincronizacao" title="Sincronização">
        <ul>
          <li>
            O app verifica e-mails novos <strong>a cada 3 minutos</strong> (padrão). Mude o
            intervalo em{' '}
            <Link className="text-primary underline" to="/configuracoes#sincronizacao">
              Configurações → Sincronização
            </Link>
            .
          </li>
          <li>
            A barra no topo mostra quanto falta para a próxima verificação.{' '}
            <strong>Sincronizar agora</strong> verifica na hora e reinicia a contagem.
          </li>
          <li>Também verifica ao voltar a internet e ao voltar para a janela do app.</li>
          <li>
            Com o app fechado não há verificação. Ao abrir, ele sincroniza imediatamente (depois de
            você digitar a senha).
          </li>
        </ul>
      </Topic>

      <Topic id="perfil" title="Perfil">
        <p>
          Em{' '}
          <Link className="text-primary underline" to="/configuracoes#perfil">
            Configurações → Perfil
          </Link>{' '}
          escolha nome, descrição e a imagem: iniciais, um ícone com cor ou uma foto (PNG, JPEG ou
          WebP, até 10 MB; a foto é reduzida e recortada em quadrado).
        </p>
      </Topic>

      <Topic id="ia" title="IA de escrita (gratuita e local)">
        <p>
          Escolha em{' '}
          <Link className="text-primary underline" to="/configuracoes#ia">
            Configurações → IA de escrita
          </Link>
          :
        </p>
        <ul>
          <li>
            <strong>IA do navegador (Chrome):</strong> usa o Gemini Nano embutido no Google Chrome
            para computador. Não precisa instalar nada; o Chrome baixa o modelo no primeiro uso, se
            o computador atender aos requisitos.
          </li>
          <li>
            <strong>Ollama no computador:</strong> instale o Ollama (ollama.com), rode{' '}
            <code>ollama pull llama3.2</code> (ou outro modelo) e inicie o Ollama permitindo este
            site com a variável <code>OLLAMA_ORIGINS</code> igual ao endereço do MARANDU MAIL.
            Depois clique em “Buscar modelos”.
          </li>
        </ul>
        <p>
          Use “Revisar texto de teste” para conferir se está funcionando. Nos dois casos o texto não
          sai do seu computador.
        </p>
        <p>
          Revisão e escrita assistida dentro do editor de e-mails: <Future /> (Etapa 4).
        </p>
      </Topic>

      <Topic id="assinatura" title="Assinatura de e-mail">
        <p>
          Construir a assinatura num montador ou inserir uma pronta, usada no envio, na resposta e
          no encaminhamento, e que se adapta à tela de quem lê: <Future /> (Etapa 4).
        </p>
      </Topic>

      <Topic id="backup" title="Backup e pastas">
        <ul>
          <li>
            <strong>Escolher pasta</strong>: define onde salvar backups e documentos gerados.
          </li>
          <li>
            <strong>Fazer backup agora</strong> salva perfil, configurações e lista de contas em um
            arquivo .json. Senhas, tokens e mensagens não entram no backup.
          </li>
          <li>
            <strong>Restaurar backup</strong> lê esse arquivo. Depois de restaurar, entre de novo
            nas contas.
          </li>
        </ul>
      </Topic>

      <Topic id="instalar" title="Instalar e atualizar">
        <p>
          O MARANDU MAIL é um app de computador. Baixe o instalador em{' '}
          <a
            className="text-primary underline"
            href="https://github.com/oliveiracarlosadv/MaranduMail/releases/latest"
            target="_blank"
            rel="noopener noreferrer"
          >
            Releases
          </a>
          : <strong>Windows</strong> (MaranduMail-Instalador-Windows.exe), <strong>macOS</strong>{' '}
          (…-macOS-AppleSilicon.pkg para M1/M2/M3/M4 ou …-macOS-Intel.pkg) e <strong>Linux</strong>{' '}
          (MaranduMail-Instalador-Linux.deb).
        </p>
        <p>
          Para atualizar, baixe e instale a versão nova por cima; contas, configurações e mensagens
          guardadas continuam. Depois de atualizar, aparece a tela com as novidades.
        </p>
      </Topic>

      <Topic id="offline" title="Sem internet">
        <p>
          O app abre normalmente sem conexão e mostra o aviso “Sem conexão” na barra do topo.
          Mensagens já sincronizadas continuam disponíveis.
        </p>
        <p>
          E-mails novos só chegam com internet. Escrever offline e enviar quando a conexão voltar:{' '}
          <Future /> (Etapa 7).
        </p>
      </Topic>

      <Topic id="privacidade" title="Privacidade">
        <p>
          Não há servidor do MARANDU MAIL. Para apagar tudo, use{' '}
          <Link className="text-primary underline" to="/configuracoes#privacidade">
            Configurações → Privacidade e dados
          </Link>
          . Isso não pode ser desfeito; faça um backup antes se quiser.
        </p>
      </Topic>

      <Topic id="problemas" title="Problemas comuns">
        <ul>
          <li>
            <strong>A barra diz “Sem conexão”:</strong> verifique a internet. A sincronização volta
            sozinha quando a conexão retorna.
          </li>
          <li>
            <strong>Windows avisa “O Windows protegeu o computador”:</strong> o instalador ainda não
            tem assinatura digital. Clique em Mais informações → Executar assim mesmo.
          </li>
          <li>
            <strong>macOS não abre o instalador:</strong> clique com o botão direito no arquivo .pkg
            e escolha Abrir.
          </li>
          <li>
            <strong>Ollama não responde:</strong> confira se ele está aberto, se o endereço é
            http://localhost:11434 e se OLLAMA_ORIGINS inclui o endereço deste site. O Chrome pode
            pedir permissão para acessar a rede local: aceite.
          </li>
          <li>
            <strong>Notificações não aparecem:</strong> libere as notificações do MARANDU MAIL nas
            configurações do sistema operacional.
          </li>
        </ul>
      </Topic>
    </div>
  );
}
