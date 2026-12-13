# Regras de segurança

- Tokens OAuth ficam só na memória dos adaptadores; somem ao fechar o app.
- Proibido gravar credenciais em localStorage, sessionStorage, IndexedDB, backup ou console.
- HTML recebido: `sanitizeIncomingHtml` + iframe `sandbox` sem `allow-scripts`.
- Imagens remotas bloqueadas por padrão.
- Ao adicionar um domínio externo, atualize a CSP em `apps/web/vite.config.ts` e `docs/SECURITY.md`.
- Ollama: apenas `localhost`/`127.0.0.1`.
- Arquivos importados (backup) sempre validados com Zod.
