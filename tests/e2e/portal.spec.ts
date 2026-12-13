import { expect, test } from '@playwright/test';

const PORTAL = 'http://localhost:4173/MaranduMail/';

test('portal apresenta o app e o botão de acesso abre o aplicativo', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(PORTAL);
  await expect(page.getByRole('heading', { level: 1, name: 'MARANDU MAIL' })).toBeVisible();
  await expect(
    page.getByText('Seu e-mail. Suas contas. Uma única experiência.').first(),
  ).toBeVisible();
  for (const id of [
    'Recursos',
    'Como funciona',
    'Privacidade em primeiro lugar',
    'Instale como aplicativo',
    'Documentação e código aberto',
    'Quem criou',
  ]) {
    await expect(page.getByRole('heading', { name: id })).toBeAttached();
  }
  expect(errors).toEqual([]);
  await page.getByRole('link', { name: 'ACESSAR O APP' }).first().click();
  await expect(page).toHaveURL(/\/MaranduMail\/app\/caixa\/entrada$/);
  await expect(page.getByRole('dialog', { name: 'Bem-vindo ao MARANDU MAIL' })).toBeVisible();
});

test('link direto para uma tela do app funciona (fallback do GitHub Pages)', async ({ page }) => {
  await page.goto(`${PORTAL}app/manual`);
  await page.getByRole('button', { name: 'Pular apresentação' }).click();
  await expect(page.getByRole('heading', { name: 'Manual do MARANDU MAIL' })).toBeVisible();
});

test('caminho inexistente fora do app volta para o portal', async ({ page }) => {
  await page.goto(`${PORTAL}nao-existe`);
  await expect(page).toHaveURL(PORTAL);
  await expect(page.getByRole('heading', { level: 1, name: 'MARANDU MAIL' })).toBeVisible();
});

test('botão "Instalar o web app" do portal abre a instalação no app', async ({ page }) => {
  await page.goto(PORTAL);
  await page.getByRole('link', { name: 'INSTALAR O WEB APP' }).first().click();
  await expect(page.getByRole('dialog', { name: 'Instalar o MARANDU MAIL' })).toBeVisible();
  await expect(page).toHaveURL(/\/app\/caixa\/entrada$/);
});
