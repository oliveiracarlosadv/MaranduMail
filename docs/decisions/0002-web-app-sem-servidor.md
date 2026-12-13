# 0002 — Web app sem servidor

**Data:** 2026-12-13 · **Situação:** aceita (decisão do fundador)

**Contexto:** o plano inicial previa NestJS, PostgreSQL, Redis e IMAP/SMTP. O fundador escolheu o mesmo modelo dos outros apps da Lex: sem servidor, dados no aparelho.
**Decisão:** site estático (GitHub Pages) + IndexedDB; Gmail e Microsoft Graph chamados direto do navegador com OAuth.
**Consequências:** custo zero e mais privacidade; sem IMAP/SMTP; sem verificação, envio agendado ou regras com o app fechado; tokens renovados a cada sessão; cada instalação própria precisa dos próprios IDs OAuth.
