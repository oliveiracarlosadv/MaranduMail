# 0003 — Verificação a cada 3 minutos

**Data:** 2026-12-13 · **Situação:** aceita

**Contexto:** pedido do fundador. Push (Pub/Sub do Google, webhooks do Graph) exige endpoint público, logo servidor.
**Decisão:** polling incremental (historyId / delta) a cada 3 minutos com o app aberto, configurável de 1 a 60; gatilhos extras ao reconectar, ao voltar à janela e pelo botão “Sincronizar agora”; barra de contagem visível.
**Consequências:** baixo consumo de cota (deltas pequenos); sem verificação com o app fechado.
