import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from './App';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App', () => {
  it('abre por padrão na caixa de entrada', async () => {
    renderAt('/');
    expect(
      await screen.findByRole('heading', { name: 'Entrada (todas as contas)' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Nenhuma conta conectada')).toBeInTheDocument();
  });

  it('mostra a barra de contagem e o botão Sincronizar agora', async () => {
    renderAt('/caixa/entrada');
    expect(
      await screen.findByRole('progressbar', { name: /próxima sincronização/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /sincronizar/i }).length).toBeGreaterThan(0);
  });

  it('navega do painel para a caixa de entrada pelo cartão de não lidas', async () => {
    renderAt('/painel');
    const card = await screen.findByRole('link', { name: /não lidas/i });
    await userEvent.click(card);
    expect(
      await screen.findByRole('heading', { name: 'Entrada (todas as contas)' }),
    ).toBeInTheDocument();
  });

  it('as configurações têm perfil, IA, backup, instalação e manual', async () => {
    renderAt('/configuracoes');
    for (const name of [
      'Perfil',
      'IA de escrita',
      'Contas do Google',
      'Diretórios',
      'Backup',
      'Instalar o app',
      'Privacidade e dados',
    ]) {
      expect(await screen.findByRole('heading', { name })).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: 'Abrir o manual' })).toBeInTheDocument();
  });

  it('mostra página de não encontrado para endereços inexistentes', async () => {
    renderAt('/nao-existe');
    expect(await screen.findByText('Página não encontrada')).toBeInTheDocument();
  });

  it('mostra a apresentação na primeira abertura e não mostra de novo depois de concluída', async () => {
    const first = renderAt('/');
    expect(
      await screen.findByRole('dialog', { name: 'Bem-vindo ao MARANDU MAIL' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(await screen.findByRole('heading', { name: 'Como funciona' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(
      await screen.findByRole('heading', { name: 'Configurações e manual' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(await screen.findByRole('heading', { name: 'Instale o app' })).toBeInTheDocument();
    expect(screen.getByText(/Adicionar à Tela de Início/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Começar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    first.unmount();
    renderAt('/');
    await screen.findByRole('heading', { name: 'Entrada (todas as contas)' });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
