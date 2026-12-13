# Editor de e-mail

Implementado na versão 0.6.0 (Etapa 4), com [Tiptap](https://tiptap.dev) (só extensões open source, MIT).

## Faixa de opções

- **Página Inicial:** Área de Transferência (colar com/sem formatação, recortar, copiar, pincel de formatação), Fonte (fonte, tamanho, aumentar/diminuir, maiúsculas e minúsculas, negrito, itálico, sublinhado com estilos, tachado, subscrito, sobrescrito, efeitos de texto, realce, cor), Parágrafo (marcadores, numeração, vários níveis, recuo, classificar, mostrar ¶, alinhamento, espaçamento de linha e parágrafo, sombreamento, bordas) e Estilos (Normal, Sem Espaçamento, Título 1–3, Citação).
- **Inserir:** tabela (grade de tamanho e barra de layout da tabela), imagens (PNG, JPG, GIF, WEBP até 5 MB), link, quebra de página, linha horizontal.
- **Layout:** folha livre, A4 retrato ou A4 paisagem; quebra de página (Ctrl+Enter).
- Responsiva por _container queries_: nomes dos grupos e galeria de estilos só em telas largas.

Código: `apps/web/src/components/RichEditor.tsx` e `editor-format.ts` (atributos de parágrafo, efeitos, sublinhados, quebra de página, maiúsculas/minúsculas, classificação).

## Saída do e-mail

`apps/web/src/lib/email-out.ts`:

- Estilos aplicados no próprio elemento (os programas de e-mail ignoram folhas de estilo), tabelas com borda, listas com numeração por nível.
- Imagens coladas viram anexos embutidos (`cid:`) em `multipart/related`.
- Versão em texto simples (`multipart/alternative`).
- Folha A4: largura da folha e `@page` com a orientação escolhida; quebras com `page-break-after`.

## Assinaturas

`apps/web/src/lib/signatures.ts` e `components/SignatureSettings.tsx`: editor (com imagem), HTML (limpo por `@marandu/email-html`) ou texto; padrão e por conta; em respostas, acima da mensagem citada.

## Ainda não implementado

- Edição direta do HTML do e-mail, modelos de mensagem e revisão com IA no editor.
