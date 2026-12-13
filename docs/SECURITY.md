# Segurança — detalhes técnicos

Política de divulgação: [../SECURITY.md](../SECURITY.md).

| Proteção                   | Como                                                                                                                                                                                                |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sem servidor intermediário | Nenhum dado passa por servidores do MARANDU MAIL                                                                                                                                                    |
| Login                      | OAuth na página oficial do Google/Microsoft (Etapa 2); o app nunca vê a senha                                                                                                                       |
| Tokens                     | Só em memória; nunca em localStorage, IndexedDB, backup ou logs                                                                                                                                     |
| HTML recebido              | `sanitizeIncomingHtml`: remove `script`, `style`, `iframe`, `form`, `svg`, `object`, manipuladores `on*`, `javascript:`; CSS perigoso neutralizado; exibição prevista em iframe `sandbox` (Etapa 3) |
| Rastreadores               | Imagens remotas e `background` bloqueados por padrão; contagem para o aviso “Mostrar imagens”                                                                                                       |
| Links                      | Externos com `target=_blank` e `rel="noopener noreferrer nofollow"`                                                                                                                                 |
| CSP (build)                | `default-src 'self'`; scripts só do próprio site e do Google Identity; conexões só com o site, APIs Gmail/Graph e Ollama local; `object-src 'none'`; `form-action 'none'`; `base-uri 'self'`        |
| Referrer                   | `no-referrer`                                                                                                                                                                                       |
| Backup                     | Validação estrita com Zod; foto só como data URL de imagem                                                                                                                                          |
| IA                         | Só local: IA embutida do Chrome ou Ollama em `localhost`                                                                                                                                            |
| Dependências               | `pnpm audit` na CI e Dependabot                                                                                                                                                                     |

Limitação: GitHub Pages não permite cabeçalhos HTTP próprios, por isso a CSP vai em `<meta>` (sem `frame-ancestors`).
