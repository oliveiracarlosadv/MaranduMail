// Aplica o tema antes da renderização para evitar o "piscar" de cores.
// Lê apenas a preferência de tema (dado não sensível) guardada pelo app.
(function () {
  try {
    var t = localStorage.getItem('marandu-theme');
    var dark =
      t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  } catch (e) {
    /* sem acesso ao armazenamento: mantém o tema do sistema */
  }
})();
