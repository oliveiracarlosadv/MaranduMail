/**
 * Novidades de cada versão, exibidas na tela "O MARANDU MAIL foi atualizado".
 * Ao lançar uma versão: aumente "version" em apps/web/package.json e acrescente um item no topo.
 * Escreva para o usuário, em frases curtas, só o que realmente mudou e funciona.
 */
export interface ReleaseNote {
  version: string;
  date: string;
  items: string[];
}

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '0.9.4',
    date: '2026-12-14',
    items: [
      'Colar textos muito grandes não trava mais o Escrever: a digitação continua rápida mesmo com documentos enormes na folha A4.',
    ],
  },
  {
    version: '0.9.3',
    date: '2026-12-14',
    items: [
      'Sincronização mais rápida: cada rodada traz a Caixa de entrada; as outras pastas (Enviados, Lixeira, suas pastas…) sincronizam quando você as abre.',
      'Caixa de entrada inteira: depois dos mais novos, o app baixa os e-mails antigos em lotes de 500, um atrás do outro, até chegar ao primeiro.',
      'No fim da lista, “Mostrar mais antigos” (antes a lista parava nos 500 mais recentes).',
    ],
  },
  {
    version: '0.9.2',
    date: '2026-12-14',
    items: [
      'Envio com anexo: barra de progresso de 0 a 100%, também no botão (“Enviando 42%”). Os 100% aparecem só quando o servidor confirma que recebeu o e-mail.',
      '“+ Salvar contato” (na mensagem aberta e no Escrever) abre a ficha do contato para preencher nome, telefone, empresa e observações antes de salvar.',
    ],
  },
  {
    version: '0.9.1',
    date: '2026-12-14',
    items: [
      'Folha A4: quebra de página automática. Ao chegar à margem de baixo, o texto continua no topo da folha seguinte.',
      'E-mail no Gmail sem lacunas: linhas em branco seguidas viram uma só, sem espaçamento extra.',
      'Texto uniforme: títulos, subtítulos e destaque usam a fonte do Corpo e nunca ficam menores que ele.',
      'Só as fontes que o Gmail tem. Fontes antigas (como Palatino) viram a mais parecida (Georgia).',
      'Enviar: a sincronização começa no clique, e a tela libera assim que o servidor aceita o e-mail (a cópia em Enviados sobe em segundo plano). Bem mais rápido com anexos.',
      'O menu “Mover para…” não fica mais transparente.',
    ],
  },
  {
    version: '0.9.0',
    date: '2026-12-14',
    items: [
      'Mover para pastas: na mensagem aberta, botão “Mover para…”; nas listas, o ícone de pasta ao lado da impressora.',
      'Criar pasta: no menu, ícone de pasta com “+” ao lado da conta, ou “Nova pasta…” dentro do “Mover para…”. A pasta é criada no servidor (no Gmail, vira marcador).',
      'Pastas com acento (ex.: Petições) são gravadas no padrão do IMAP e aparecem certas no webmail.',
    ],
  },
  {
    version: '0.8.1',
    date: '2026-12-13',
    items: [
      'A confirmação de leitura agora vem marcada por padrão no Escrever (desmarque se não quiser pedir o aviso).',
    ],
  },
  {
    version: '0.8.0',
    date: '2026-12-13',
    items: [
      'Grupos de contatos (no menu, abaixo de Contatos): junte vários e-mails num grupo e escreva para todos de uma vez, no Para ou em cópia oculta. No Escrever, digite o nome do grupo no Para.',
      'Rascunhos: o e-mail começado e não enviado fica salvo sozinho em Rascunhos. Clique para continuar ou descarte.',
      'No Escrever, aparece qual perfil de estilos do editor está em uso, com troca ali mesmo.',
      'Engrenagem de Configurações ao lado da barra de sincronização.',
      'A folha padrão do Escrever agora é A4 Retrato.',
      'Enviados: o e-mail enviado aparece na hora, sem esperar a próxima sincronização.',
    ],
  },
  {
    version: '0.7.1',
    date: '2026-12-13',
    items: [
      'Contatos: marque um, vários ou todos e apague de uma vez (o botão Apagar todos não funcionava no app de computador).',
    ],
  },
  {
    version: '0.7.0',
    date: '2026-12-13',
    items: [
      'Programar envio: escolha dia e hora; acompanhe, mude ou cancele em Programados.',
      'Botão Imprimir em cada e-mail da lista (Entrada, Enviados…) e no Escrever. O cabeçalho mostra remetente, destinatário, data e assunto, e o PDF recebe o nome do assunto.',
      'Confirmação de leitura: peça ao enviar e acompanhe em Relatório de leitura.',
      'Perfis de estilo: Títulos, Subtítulos, Texto destacado e Corpo do jeito que você quiser (Configurações → Estilos do editor).',
      'Fontes gratuitas incluídas no app; padrão Arial, Times New Roman e Palatino Linotype. Tamanho de 8 a 40, padrão 12, justificado.',
      'Janela Parágrafo (recuos, primeira linha, deslocamento, espaçamento) e réguas em cima e na lateral.',
      'Contatos: importar .csv, salvar ao escrever, apagar todos. Enviados em tabela com data, assunto e destinatário.',
      'Leitura do e-mail com margens confortáveis e som de vento ao enviar.',
    ],
  },
  {
    version: '0.6.0',
    date: '2026-12-13',
    items: [
      'Escrever ganhou uma faixa de opções como a do Word: fonte, tamanho, cores, realce, estilos, listas, recuo, espaçamento, bordas, tabelas, imagens e links.',
      'Folha A4 em retrato ou paisagem e quebra de página (Ctrl+Enter), na aba Layout.',
      'Nova aba Contatos: salve, busque, importe e exporte (.vcf). Os contatos aparecem como sugestão no Para.',
      'Assinaturas de e-mail nas Configurações, com texto, imagem ou HTML, e uma para cada conta.',
      'Nome de exibição: escolha o nome que aparece para quem recebe seus e-mails.',
      'A senha é pedida uma vez só: fica guardada criptografada pelo cofre do computador.',
      'O app não sai mais da tela e se recupera sozinho se algo der errado.',
    ],
  },
  {
    version: '0.5.0',
    date: '2026-12-13',
    items: [
      'Suas pastas e marcadores do Gmail (e de qualquer e-mail) agora aparecem no menu, abaixo de cada conta.',
      'Novo botão Imprimir na mensagem (imprima ou salve como PDF).',
      'Quando o provedor pede "senha de app", o app mostra o passo a passo e o botão que abre a página certa.',
      'O MARANDU MAIL agora é só app de computador (Windows, macOS e Linux).',
    ],
  },
  {
    version: '0.4.0',
    date: '2026-12-13',
    items: [
      'Novo app de computador (Windows, macOS e Linux) que conecta qualquer e-mail por IMAP, POP3 e SMTP.',
      'Configuração automática pelo endereço de e-mail, ou manual (servidor, porta e segurança).',
      'A senha não fica guardada: é pedida a cada abertura do app.',
      'No navegador, a tela Contas mostra o botão para baixar o app de computador.',
    ],
  },
  {
    version: '0.3.0',
    date: '2026-12-13',
    items: [
      'Entre com sua conta do Gmail (botão "Entrar com Google" em Contas).',
      'Seus e-mails aparecem na caixa de entrada e são verificados a cada 3 minutos.',
      'Abra e leia as mensagens com segurança, com anexos e imagens bloqueadas até você liberar.',
      'Novo botão Escrever: envie, responda, responda a todos e encaminhe, com anexos.',
      'Arquivar, excluir, marcar como spam, favoritar e marcar como não lida.',
      'Nova aba Diretórios: escolha a pasta dos arquivos e a dos backups.',
      'Backup automático diário ou semanal na pasta escolhida.',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-13',
    items: [
      'Novo botão "Instalar o app" no topo da tela.',
      'O app agora se atualiza sozinho ao ser aberto e mostra esta tela com as novidades.',
      'Novo portal do projeto, com o botão de acesso ao app.',
    ],
  },
  {
    version: '0.1.0',
    date: '2026-12-12',
    items: ['Primeira versão: caixa de entrada, painel, configurações, manual e uso sem internet.'],
  },
];

function parse(v: string): number[] {
  return v.split('.').map((n) => Number.parseInt(n, 10) || 0);
}

/** Compara versões "x.y.z": negativo se a < b, zero se iguais, positivo se a > b. */
export function compareVersions(a: string, b: string): number {
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** Notas das versões posteriores a `seen` até `current` (inclusive), da mais nova para a mais antiga. */
export function notesSince(seen: string, current: string, notes = RELEASE_NOTES): ReleaseNote[] {
  return notes.filter(
    (n) =>
      compareVersions(n.version, current) <= 0 &&
      (seen === '' || compareVersions(n.version, seen) > 0),
  );
}
