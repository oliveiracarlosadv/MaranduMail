import { Button } from '@marandu/ui';
import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md p-10 text-center">
      <h1 className="text-xl font-semibold">Página não encontrada</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        O endereço acessado não existe no MARANDU MAIL.
      </p>
      <Button asChild className="mt-6">
        <Link to="/caixa/entrada">Ir para a caixa de entrada</Link>
      </Button>
    </div>
  );
}
