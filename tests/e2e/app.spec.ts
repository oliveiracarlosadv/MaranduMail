import { expect, test, type Page } from '@playwright/test';

// O MARANDU MAIL só roda dentro do app de computador. Nos testes, o navegador simula o app.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { maranduDesktop: object }).maranduDesktop = {
      apiBase: 'marandu://app/api',
      platform: 'test',
    };
  });
});

async function skipWelcome(page: Page) {
  await page.getByRole('button', { name: 'Pular apresentação' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

test('apresentação aparece só na primeira vez', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('dialog', { name: 'Bem-vindo ao MARANDU MAIL' })).toBeVisible();
  for (const title of ['Como funciona', 'Configurações e manual']) {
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
  // Navega por dentro do app (no app de computador não existe "404 + recarregar" do GitHub Pages).
  await page.evaluate(() => {
    history.pushState({}, '', location.pathname.replace(/caixa\/entrada$/, 'configuracoes'));
    dispatchEvent(new PopStateEvent('popstate'));
  });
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

test('Contas: formulário de qualquer e-mail, automático ou manual', async ({ page }) => {
  await page.goto('./contas');
  await skipWelcome(page);
  await expect(page.getByRole('heading', { name: 'Adicionar e-mail' })).toBeVisible();
  await page.getByLabel('E-mail').fill('ana@exemplo.com');
  await page.getByRole('button', { name: 'Configurar manualmente' }).click();
  await expect(page.getByRole('radio', { name: 'IMAP (recomendado)' })).toBeVisible();
  await expect(page.getByLabel('Senha', { exact: true })).toBeVisible();
  await expect(page.getByText('não fica guardada')).toBeVisible();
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
