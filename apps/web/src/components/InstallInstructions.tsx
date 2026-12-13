/** Passo a passo de instalação para navegadores sem botão automático (Safari, Firefox…). */
export function InstallInstructions() {
  return (
    <ul className="list-disc space-y-1 pl-5 text-left text-sm">
      <li>
        <strong>Chrome ou Edge (computador):</strong> ícone de instalar na barra de endereço, ou
        menu ⋮ → “Instalar MARANDU MAIL”.
      </li>
      <li>
        <strong>iPhone e iPad (Safari):</strong> botão Compartilhar → “Adicionar à Tela de Início”.
      </li>
      <li>
        <strong>Safari no Mac:</strong> menu Arquivo → “Adicionar ao Dock”.
      </li>
      <li>
        <strong>Android (Chrome):</strong> menu ⋮ → “Instalar app”.
      </li>
      <li>
        <strong>Firefox (computador):</strong> não instala apps da web; use pela aba normalmente.
      </li>
    </ul>
  );
}
