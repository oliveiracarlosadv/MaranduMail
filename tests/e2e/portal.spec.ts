import { expect, test } from '@playwright/test';

const PORTAL = 'http://localhost:4173/MaranduMail/';
const RELEASES = 'https://github.com/oliveiracarlosadv/MaranduMail/releases/latest/download/';

test('portal apresenta o app e os instaladores para Windows, macOS e Linux', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(PORTAL);
  await expect(page.getByRole('heading', { level: 1, name: 'MARANDU MAIL' })).toBeVisible();
  for (const id of [
    'Recursos',
    'Como funciona',
    'Privacidade em primeiro lugar',
    'Baixe o instalador',
    'Documentação e código aberto',
    'Quem criou',
  ]) {
    await expect(page.getByRole('heading', { name: id })).toBeAttached();
  }
  for (const [name, file] of [
    ['Windows', 'MaranduMail-Instalador-Windows.exe'],
    ['macOS · Apple Silicon', 'MaranduMail-Instalador-macOS-AppleSilicon.pkg'],
    ['macOS · Intel', 'MaranduMail-Instalador-macOS-Intel.pkg'],
    ['Linux', 'MaranduMail-Instalador-Linux.deb'],
  ]) {
    await expect(page.getByRole('link', { name: new RegExp(`^${name}`) })).toHaveAttribute(
      'href',
      RELEASES + file,
    );
  }
  await expect(page.getByText('INSTALAR O WEB APP')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('no navegador, o endereço do app leva ao download', async ({ page }) => {
  await page.goto(`${PORTAL}app/`);
  await expect(
    page.getByRole('heading', { name: 'MARANDU MAIL é um app de computador' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /Windows/ })).toHaveAttribute(
    'href',
    RELEASES + 'MaranduMail-Instalador-Windows.exe',
  );
});

test('caminho inexistente fora do app volta para o portal', async ({ page }) => {
  await page.goto(`${PORTAL}nao-existe`);
  await expect(page).toHaveURL(PORTAL);
  await expect(page.getByRole('heading', { level: 1, name: 'MARANDU MAIL' })).toBeVisible();
});
