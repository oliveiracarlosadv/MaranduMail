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
  ['escrever', 'Escrever (editor)'],
  ['contatos', 'Contatos'],
  ['grupos', 'Grupos de contatos'],
  ['rascunhos', 'Rascunhos'],
  ['estilos', 'Estilos, fontes e régua'],
  ['leitura', 'Confirmação de leitura'],
  ['programar', 'Programar e imprimir'],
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
          <strong>Mover para pastas:</strong> na mensagem aberta, botão “Mover para…”; nas listas, o
          ícone de pasta ao lado da impressora. Escolha a pasta (Caixa de entrada, Arquivados ou uma
          pasta sua) ou clique em “Nova pasta…”, dê o nome e “Criar e mover”. A mudança é feita no
          servidor: aparece igual no webmail e no celular.
        </p>
        <p>
          <strong>Criar pasta:</strong> no menu, em Contas, clique no ícone de pasta com “+” ao lado
          do e-mail da conta, digite o nome e “Criar”. No Gmail, a pasta vira um marcador. Contas
          POP3 não têm pastas no servidor (só baixam a Caixa de entrada): para usar pastas, conecte
          a conta por IMAP.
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
          digite a senha e clique em “Conectar”. A senha é pedida uma vez só: fica guardada
          criptografada pelo cofre do computador. Para apagá-la, use “Esquecer senha” em Contas.
          Gmail, Yahoo e iCloud pedem uma senha de app.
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
            <strong>Caixa de entrada inteira:</strong> cada sincronização traz a Caixa de entrada;
            depois dos e-mails mais novos, o app busca os antigos em lotes de 500, um atrás do
            outro, até baixar todos.
          </li>
          <li>
            <strong>Outras pastas</strong> (Enviados, Lixeira, Arquivados, suas pastas…) sincronizam
            quando você as abre, e enquanto ficam abertas. Assim tudo fica mais rápido.
          </li>
          <li>
            A lista mostra 200 e-mails por vez; no fim dela, <strong>Mostrar mais antigos</strong>{' '}
            traz os seguintes.
          </li>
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
            <strong>Sincronizar agora</strong> verifica na hora e reinicia a contagem. A{' '}
            <strong>engrenagem</strong> ao lado abre as Configurações.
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

      <Topic id="escrever" title="Escrever (editor estilo Word)">
        <p>
          A tela Escrever tem uma faixa de opções como a do Word. Em <strong>Página Inicial</strong>
          : colar, recortar, copiar e pincel de formatação; fonte, tamanho, maiúsculas e minúsculas,
          negrito, itálico, sublinhado, tachado, subscrito, sobrescrito, efeitos, realce e cor;
          marcadores, numeração, listas de vários níveis (Tab desce um nível), recuo, classificar de
          A a Z, mostrar ¶, alinhamento, espaçamento, sombreamento e bordas; e os estilos (Normal,
          Sem Espaçamento, Títulos e Citação).
        </p>
        <p>
          Em <strong>Inserir</strong>: tabela (escolha o tamanho na grade), imagens, link e linha.
          Em <strong>Layout</strong>: folha <strong>A4 Retrato</strong> (padrão),{' '}
          <strong>A4 Paisagem</strong> ou <strong>Livre</strong> (largura do e-mail), e{' '}
          <strong>Quebra de Página</strong> (Ctrl+Enter). Em A4, as linhas cinza mostram o fim de
          cada folha e, ao imprimir, o e-mail usa papel A4 na orientação escolhida.
        </p>
        <p>
          Acima do editor, <strong>Perfil do editor</strong> mostra qual perfil de estilos está em
          uso (fontes, tamanhos e parágrafos). Com mais de um perfil, troque ali mesmo;{' '}
          <strong>Editar perfis</strong> abre Configurações → Estilos do editor.
        </p>
        <p>
          O e-mail sai formatado e com uma versão em texto simples para quem não lê formatação. As
          imagens coladas vão dentro do e-mail.
        </p>
      </Topic>

      <Topic id="contatos" title="Contatos">
        <p>
          Na aba <strong>Contatos</strong> você salva nome, e-mail, telefone, empresa e observações;
          busca, marca favoritos, edita e exclui. Para trazer seus contatos do Google, do Outlook,
          do celular ou de uma planilha, use <strong>Importar (.vcf ou .csv)</strong>: o app
          reconhece as colunas (Nome, Sobrenome, E-mail, Telefone, Empresa…), inclusive o CSV do
          Outlook em português. <strong>Exportar (.vcf)</strong> leva os contatos para outros
          programas. Para apagar, marque a caixinha de um ou mais contatos, ou{' '}
          <strong>Selecionar todos</strong>, e clique em <strong>Apagar selecionados</strong> (o app
          pede confirmação; os e-mails não são apagados).
        </p>
        <p>
          Quem recebe seus e-mails é salvo automaticamente. No Escrever, endereços que ainda não
          estão nos Contatos aparecem abaixo do Para: clique para abrir a ficha do contato. Ao abrir
          uma mensagem, use <strong>+ Salvar contato</strong>: abre a mesma ficha, já com nome e
          e-mail, para completar telefone, empresa e observações antes de salvar. Ao digitar no
          Para, Cc ou Cco, os contatos aparecem como sugestão (setas e Enter).
        </p>
      </Topic>

      <Topic id="grupos" title="Grupos de contatos">
        <p>
          Logo abaixo de <strong>Contatos</strong>, no menu, fica{' '}
          <strong>Grupos de contatos</strong>. Clique em <strong>Novo grupo</strong>, dê um nome
          (por exemplo, Clientes), marque os contatos (ou <strong>Marcar todos</strong>) e, se
          quiser, cole outros e-mails.
        </p>
        <p>
          Em cada grupo, <strong>Escrever</strong> coloca todos no Para e{' '}
          <strong>Em cópia oculta</strong> coloca todos no Cco, para ninguém ver o e-mail dos
          outros. No Escrever, digite o nome do grupo no Para, Cc ou Cco e escolha a sugestão
          marcada como grupo: todos entram de uma vez. Excluir um grupo não apaga os contatos. Os
          grupos entram no backup.
        </p>
      </Topic>

      <Topic id="rascunhos" title="Rascunhos">
        <p>
          O e-mail que você começa e não envia fica salvo sozinho em <strong>Rascunhos</strong>,
          poucos segundos depois de cada alteração e ao sair da tela (aparece “Rascunho salvo às…”).
          Clique no rascunho para continuar; <strong>Descartar</strong> apaga. Ao enviar ou
          programar, ele sai de Rascunhos e o e-mail enviado aparece em Enviados na hora. Os
          rascunhos ficam neste computador e os anexos não são guardados: anexe de novo antes de
          enviar.
        </p>
      </Topic>

      <Topic id="estilos" title="Estilos, fontes, parágrafo e régua">
        <p>
          Em <strong>Configurações → Estilos do editor</strong> você salva o seu perfil: Títulos 1,
          2 e 3, Subtítulos 1, 2 e 3, Texto destacado e Corpo do texto, cada um com fonte, tamanho,
          negrito/itálico/sublinhado, maiúsculas, cor, alinhamento, entre linhas, espaço antes e
          depois e recuos. Há modelos prontos (Padrão em Arial, Jurídico em Times New Roman,
          Clássico em Georgia) e você pode ter vários perfis. No editor, escolha o estilo na caixa{' '}
          <strong>Estilos</strong>.
        </p>
        <p>
          Fontes: só as que o Gmail tem (Arial, Times New Roman, Georgia, Garamond, Verdana, Tahoma,
          Trebuchet MS, Arial Narrow, Arial Black, Comic Sans MS e Courier New), para o e-mail
          chegar igual para quem recebe. Fonte de versões antigas é trocada pela mais parecida.
          Títulos, subtítulos e destaque usam a fonte do Corpo e nunca ficam menores que ele; linhas
          em branco seguidas viram uma só, sem lacunas. O tamanho vai de 8 a 40; o padrão é 12, com
          texto justificado.
        </p>
        <p>
          <strong>Barra de envio:</strong> quando o e-mail tem anexo, aparece uma barra de 0 a 100%
          (e o botão mostra “Enviando 42%”). Ela mede o que já saiu para o servidor; os 100%
          aparecem só quando o servidor confirma que recebeu o e-mail.
        </p>
        <p>
          <strong>Folha A4:</strong> a quebra de página é automática. Quando o texto chega à margem
          de baixo, continua no topo da folha seguinte (o parágrafo é dividido na linha certa). A
          quebra manual (Ctrl+Enter) também leva o resto para a folha seguinte.
        </p>
        <p>
          A setinha no canto do grupo <strong>Parágrafo</strong> abre a janela com recuo à esquerda
          e à direita, recuo especial (primeira linha ou deslocamento), espaço antes e depois,
          espaçamento entre linhas (simples, 1,5, duplo, pelo menos, exatamente, múltiplos) e “não
          adicionar espaço entre parágrafos do mesmo estilo”. As <strong>réguas</strong> em cima e
          na lateral mostram centímetros; na de cima, arraste ▽ (primeira linha), △ (deslocamento),
          ▭ (recuo à esquerda) e △ à direita. A caixa <strong>Régua</strong> mostra ou esconde.
        </p>
      </Topic>

      <Topic id="leitura" title="Confirmação e relatório de leitura">
        <p>
          No Escrever, <strong>Solicitar confirmação de leitura</strong> vem marcada por padrão
          (desmarque se não quiser pedir o aviso). Em <strong>Relatório de leitura</strong> você vê,
          para cada envio, quem confirmou e quando. Atenção: quem decide é o programa de quem
          recebe. Alguns enviam sozinhos, outros perguntam, e alguns (como o Gmail pessoal) nunca
          enviam; “aguardando” não quer dizer que não foi lido.
        </p>
        <p>
          Quando alguém pede confirmação a você, a mensagem aberta pergunta se quer enviar. Nada é
          enviado sem você clicar.
        </p>
      </Topic>

      <Topic id="programar" title="Programar envio e imprimir">
        <p>
          No Escrever, <strong>Programar</strong> escolhe dia e hora. O e-mail fica em{' '}
          <strong>Programados</strong> (mudar horário, enviar agora ou cancelar) e sai sozinho com o
          app aberto; se o app estiver fechado na hora, sai assim que você abri-lo.
        </p>
        <p>
          <strong>Imprimir</strong> aparece na mensagem aberta, em cada e-mail das listas e no
          Escrever. O cabeçalho traz REMETENTE, DESTINATÁRIO (com o nome completo salvo nos
          Contatos; para as suas contas, o nome de exibição ou o nome do seu Perfil), DATA DE ENVIO
          e ASSUNTO, e uma linha verde antes do texto. Ao salvar como PDF, o nome sugerido é o
          assunto. Ao enviar, toca um som de vento (desligue em Configurações → Notificações).
        </p>
      </Topic>

      <Topic id="assinatura" title="Assinatura de e-mail">
        <p>
          Em <strong>Configurações → Assinaturas</strong>, crie quantas quiser, de três jeitos:{' '}
          <strong>Editor</strong> (texto formatado e imagem, como logotipo ou foto),{' '}
          <strong>HTML</strong> (cole o código de um gerador de assinaturas; scripts e códigos
          ativos são removidos por segurança) ou <strong>Texto simples</strong>. Uma delas é a{' '}
          <strong>padrão</strong>, e você pode escolher outra para cada conta.
        </p>
        <p>
          No Escrever, a assinatura aparece abaixo do texto e pode ser trocada ou tirada antes de
          enviar. Em respostas e encaminhamentos, ela vai acima da mensagem citada.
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
