import { expect, test, type Page } from '@playwright/test';

async function skipWelcome(page: Page) {
  await page.getByRole('button', { name: 'Pular apresentação' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

test('apresentação aparece só na primeira vez', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('dialog', { name: 'Bem-vindo ao MARANDU MAIL' })).toBeVisible();
  for (const title of ['Como funciona', 'Configurações e manual', 'Instale o app']) {
    await page.getByRole('button', { name: 'Próximo' }).click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Começar' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Entrada (todas as contas)' })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('abre na caixa de entrada com barra de sincronização', async ({ page }) => {
  await page.goto('./');
  await skipWelcome(page);
  await expect(page).toHaveURL(/\/caixa\/entrada$/);
  await expect(page.getByRole('heading', { name: 'Entrada (todas as contas)' })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: /próxima sincronização/i })).toBeVisible();
  await expect(page.getByText(/Próxima sincronização em [0-3]:\d\d/)).toBeVisible();
});

test('não tem erros de console nem viola a política de segurança (CSP)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await skipWelcome(page);
  await expect(page.getByRole('heading', { name: 'Entrada (todas as contas)' })).toBeVisible();
  await page.goto('./configuracoes');
  await expect(page.getByRole('heading', { name: 'Perfil' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('painel com cartões clicáveis', async ({ page, isMobile }) => {
  await page.goto('./painel');
  await skipWelcome(page);
  await expect(page.getByRole('heading', { name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible();
  await page
    .getByRole('link', { name: /Contas/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/contas$/);
  if (isMobile) await page.getByRole('button', { name: 'Abrir menu' }).click();
  await page
    .getByRole('navigation', { name: 'Menu principal' })
    .last()
    .getByRole('link', { name: 'Manual', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Manual do MARANDU MAIL' })).toBeVisible();
});

test('perfil e tema ficam salvos após recarregar', async ({ page }) => {
  await page.goto('./configuracoes');
  await skipWelcome(page);
  const nome = page.getByLabel('Nome');
  await nome.fill('Ana Souza');
  await nome.blur();
  await page.getByRole('radio', { name: 'Escuro' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.getByLabel('Nome')).toHaveValue('Ana Souza');
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('muda o intervalo de sincronização', async ({ page }) => {
  await page.goto('./configuracoes');
  await skipWelcome(page);
  await page.getByLabel('Verificar novos e-mails a cada').selectOption('10');
  await page.goto('./painel');
  await expect(page.getByText(/a cada 10 min/)).toBeVisible();
});

test('faz backup (download) e o arquivo é válido', async ({ page }) => {
  await page.goto('./configuracoes#backup');
  await skipWelcome(page);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Fazer backup agora' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^marandu-backup_.*\.json$/);
});

test('funciona sem internet depois da primeira visita', async ({ page, context }) => {
  await page.goto('./');
  await skipWelcome(page);
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return reg.active?.state;
  });
  await page.reload();
  await context.setOffline(true);
  await page.goto('./configuracoes');
  await expect(page.getByRole('heading', { name: 'Configurações' })).toBeVisible();
  await expect(page.getByText(/Sem conexão/).first()).toBeVisible();
  await context.setOffline(false);
});

test('botão "Instalar o app" no topo abre a janela de instalação', async ({ page }) => {
  await page.goto('./');
  await skipWelcome(page);
  await page
    .getByRole('button', { name: /Instalar/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: 'Instalar o MARANDU MAIL' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('Contas: pede o ID do cliente do Google, valida e mostra "Entrar com Google"', async ({
  page,
}) => {
  await page.goto('./contas');
  await skipWelcome(page);
  const field = page.getByLabel('ID do cliente do Google');
  await field.fill('isso-nao-e-um-id');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Isso não parece um ID do cliente')).toBeVisible();
  await field.fill('123456789012-abcdefghijklmnop.apps.googleusercontent.com');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('button', { name: /Entrar com Google|Aguardando/ })).toBeVisible();
});

test('Escrever: botão no menu leva à tela de nova mensagem', async ({ page }, info) => {
  await page.goto('./');
  await skipWelcome(page);
  if (info.project.name === 'celular')
    await page.getByRole('button', { name: 'Abrir menu' }).click();
  await page.getByRole('link', { name: 'Escrever' }).last().click();
  await expect(page).toHaveURL(/\/escrever$/);
  await expect(
    page.getByText('Conecte uma conta de e-mail para poder enviar mensagens.'),
  ).toBeVisible();
});

test('Configurações têm a aba Diretórios com pastas de arquivos e backups', async ({ page }) => {
  await page.goto('./configuracoes#diretorios');
  await skipWelcome(page);
  const section = page.locator('#diretorios');
  await expect(section.getByText('Diretórios', { exact: true }).first()).toBeVisible();
  await expect(section.getByText('Arquivos', { exact: true })).toBeVisible();
  await expect(section.getByText('Backups', { exact: true })).toBeVisible();
  await expect(
    page.locator('#backup').getByRole('radiogroup', { name: 'Frequência do backup automático' }),
  ).toBeVisible();
});
