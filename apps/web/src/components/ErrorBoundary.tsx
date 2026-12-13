import { Button } from '@marandu/ui';
import { AlertTriangle } from 'lucide-react';
import { Component, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

/**
 * Se uma tela falhar, mostra um aviso com saída em vez de deixar a janela em branco.
 * `resetKey` (o endereço atual) limpa o erro ao navegar para outra tela.
 */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error) {
    console.error('Falha na tela:', error);
  }

  override componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-lg space-y-4 p-8 text-center">
        <AlertTriangle className="mx-auto size-10 text-amber-500" aria-hidden />
        <h1 className="text-xl font-semibold">Algo deu errado nesta tela</h1>
        <p className="text-sm text-muted-foreground">
          Seus e-mails e contas estão seguros. Volte para a caixa de entrada ou recarregue o app.
        </p>
        <p className="rounded bg-muted p-2 font-mono text-xs break-words text-muted-foreground">
          {this.state.error.message}
        </p>
        <div className="flex justify-center gap-2">
          <Button
            onClick={() => {
              this.setState({ error: null });
              window.history.pushState({}, '', `${import.meta.env.BASE_URL}caixa/entrada`);
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
          >
            Ir para a caixa de entrada
          </Button>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Recarregar
          </Button>
        </div>
      </div>
    );
  }
}
