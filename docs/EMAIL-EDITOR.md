# Editor de e-mail

> **FUTURA IMPLEMENTAÇÃO (Etapa 4).**

Planejado:

- Tiptap (apenas extensões open source), com barra em abas: Página Inicial, Inserir, Layout, Assinatura, HTML, Visualizar.
- Formatação completa (fontes, tamanhos, cores, destaque, alinhamentos, espaçamentos, recuos, títulos, listas), links, imagens, tabelas, separadores, modelos.
- Desfazer/refazer, contadores de palavras e caracteres, salvamento automático, pré-visualização, edição do HTML.
- **Assinaturas:** construir pelo montador (nome, cargo, empresa, contatos, foto ou logo, cores) ou inserir uma pronta (HTML colado e sanitizado). Aplicada automaticamente em envio, resposta e encaminhamento. HTML **responsivo**, em layout fluido de tabelas e imagens com largura máxima, que se adapta à tela de quem lê, com pré-visualização em computador e celular.
- Pipeline de saída em `@marandu/email-html`: sanitização, CSS inline, ajustes para Outlook (Word), Gmail e Apple Mail, e versão em texto puro.
- Revisão e escrita assistida com a IA local escolhida em Configurações.
