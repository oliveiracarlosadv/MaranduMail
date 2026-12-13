> **Descontinuado na versão 0.5.0.** O MARANDU MAIL deixou de ser instalável pelo navegador e passou a ser só app de computador (Windows, macOS e Linux). O arquivo `apps/web/public/sw.js` existe apenas para remover o Service Worker antigo de quem tinha instalado. Este documento fica como registro histórico.

# PWA e uso offline

- **Manifesto:** nome, ícones (192, 512, maskable, SVG), cores, `display: standalone`, escopo igual ao caminho base do app (`/MaranduMail/app/` no GitHub Pages; o portal fica fora do escopo).
- **Service Worker** (Workbox via vite-plugin-pwa, modo `generateSW`): pré-carrega HTML, JS, CSS e ícones; rotas do app caem em `index.html` (abre offline em qualquer tela).
- **Atualizações:** quando há versão nova, aparece “Há uma nova versão do MARANDU MAIL” com o botão **Atualizar**. Na primeira instalação aparece “Pronto! O app agora abre mesmo sem internet” (some sozinho).
- **Dados:** respostas das APIs de e-mail **não** vão para o cache do Service Worker; os dados ficam no IndexedDB, sob controle do app.
- **Sem internet:** a barra mostra “Sem conexão”, a verificação é pausada e volta sozinha quando a conexão retorna.
- **Limites:** com o app fechado o navegador não roda a verificação a cada 3 minutos (APIs de sincronização em segundo plano não garantem intervalo e não existem em Safari e Firefox).
- **Instalação:** botão em Configurações → Instalar o app (quando o navegador oferece `beforeinstallprompt`) ou passo a passo.

**FUTURA IMPLEMENTAÇÃO (Etapa 7):** fila de operações offline (marcar, mover, enviar) com sincronização e tratamento de conflitos ao reconectar.
