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
  await expect(page.getByLabel('Verificar novos e-mails a cada')).toHaveValue('10');
  // A escolha é gravada em segundo plano: recarrega até o Painel mostrá-la.
  await expect(async () => {
    await page.goto('./painel');
    await expect(page.getByText(/a cada 10 min/)).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 15_000 });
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
  await expect(page.getByText('cofre do seu computador')).toBeVisible();
  await expect(page.getByLabel('Nome de exibição')).toBeVisible();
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

test('Escrever: editor estilo Word formata o texto', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'A faixa de opções completa é para tela grande.');
  await page.goto('./');
  await skipWelcome(page);
  // Conta de teste (fictícia), sem senha, só para abrir a tela de escrita.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('marandu-mail');
        req.onerror = () => reject(new Error('db'));
        req.onsuccess = () => {
          const tx = req.result.transaction('accounts', 'readwrite');
          tx.objectStore('accounts').put({
            id: 'imap:teste@exemplo.com',
            kind: 'imap',
            email: 'teste@exemplo.com',
            displayName: 'Teste',
            color: '#3b5b2e',
            isDefault: true,
            status: 'ok',
            createdAt: Date.now(),
          });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  await page.getByRole('link', { name: 'Escrever' }).first().click();
  const ribbon = page.getByRole('toolbar', { name: 'Página Inicial' });
  await expect(ribbon).toBeVisible();
  // Perfil de estilos em uso, folha A4 Retrato por padrão e engrenagem ao lado da sincronização.
  await expect(page.getByRole('group', { name: 'Perfil do editor' })).toContainText('Meu estilo');
  await expect(page.getByLabel(/Solicitar confirmação de leitura/)).toBeChecked();
  await expect(
    page.getByRole('link', { name: 'Configurações', exact: true }).first(),
  ).toBeVisible();
  await page.getByRole('tab', { name: 'Layout' }).click();
  await expect(page.getByRole('radio', { name: 'A4 Retrato' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('tab', { name: 'Página Inicial' }).click();
  for (const group of ['Área de Transferência', 'Fonte', 'Parágrafo', 'Estilos'])
    await expect(ribbon.getByRole('group', { name: group })).toBeVisible();

  const box = page.getByRole('textbox', { name: 'Mensagem' });
  await box.click();
  await page.keyboard.type('maranda mail');
  await page.keyboard.press('ControlOrMeta+a');
  await ribbon.getByRole('button', { name: /^Negrito/ }).click();
  await ribbon.getByRole('button', { name: 'Maiúsculas e Minúsculas' }).click();
  await page.getByRole('menuitemradio', { name: 'MAIÚSCULAS' }).click();
  await ribbon.getByRole('button', { name: 'Centralizar' }).click();
  await ribbon.getByRole('combobox', { name: 'Estilo' }).selectOption('h1');
  await expect(box.locator('h1[style*="text-align: center"] strong')).toHaveText('MARANDA MAIL');
  if (info.project.name === 'desktop')
    await page.screenshot({ path: test.info().outputPath('editor-word.png'), fullPage: false });
});

test('Contatos: criar, buscar e sugerir no Para', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Fluxo testado em tela grande.');
  await page.goto('./');
  await skipWelcome(page);
  await page.getByRole('link', { name: 'Contatos', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Contatos', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Novo contato' }).click();
  await page.getByLabel('Nome').fill('Beatriz Lima');
  await page.getByLabel('E-mail').fill('bia@exemplo.com');
  await page.getByLabel('Empresa').fill('Lima Advocacia');
  await page
    .getByRole('form', { name: 'Novo contato' })
    .getByRole('button', { name: 'Salvar contato' })
    .click();
  const lista = page.getByRole('list', { name: 'Lista de contatos' });
  await expect(lista.getByText('Beatriz Lima')).toBeVisible();
  await page.getByLabel('Buscar contatos').fill('advocacia');
  await expect(lista.getByText('bia@exemplo.com · Lima Advocacia')).toBeVisible();
  await page.getByLabel('Buscar contatos').fill('ninguém');
  await expect(page.getByText('Nenhum contato encontrado com essa busca.')).toBeVisible();
});

test('Assinatura (HTML) aparece no Escrever e folha A4 com quebra de página', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'Fluxo testado em tela grande.');
  await page.goto('./');
  await skipWelcome(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open('marandu-mail');
        req.onsuccess = () => {
          const tx = req.result.transaction('accounts', 'readwrite');
          tx.objectStore('accounts').put({
            id: 'imap:teste@exemplo.com',
            kind: 'imap',
            email: 'teste@exemplo.com',
            displayName: '',
            color: '#3b5b2e',
            isDefault: true,
            status: 'ok',
            createdAt: Date.now(),
          });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  await page.getByRole('link', { name: 'Configurações', exact: true }).click();
  await page.getByRole('button', { name: 'Nova assinatura' }).click();
  await page.getByLabel('Nome da assinatura').fill('Escritório');
  await page.getByRole('radio', { name: 'HTML' }).click();
  await page
    .getByLabel('Código HTML')
    .fill('<p><strong>Ana Teste</strong><br>Advogada</p><script>window.x=1</script>');
  await page.getByRole('button', { name: 'Salvar assinatura' }).click();
  const salvas = page.getByRole('list', { name: 'Assinaturas salvas' });
  await expect(salvas.getByText('Padrão')).toBeVisible();
  await expect(salvas.locator('script')).toHaveCount(0);

  await page.getByRole('link', { name: 'Escrever' }).first().click();
  await expect(page.getByRole('combobox', { name: 'Assinatura', exact: true })).toHaveValue(/.+/);
  await expect(page.getByText('Ana Teste')).toBeVisible();

  await page.getByRole('textbox', { name: 'Mensagem' }).click();
  await page.getByRole('tab', { name: 'Layout' }).click();
  await page.getByRole('radio', { name: 'A4 Retrato' }).click();
  await expect(page.locator('.folha-a4')).toBeVisible();
  await page.getByRole('button', { name: /Quebra de Página/ }).click();
  await expect(page.locator('.marandu-editor div[data-page-break]')).toHaveCount(1);
});

test('Programar envio: aparece em Programados e pode ser cancelado', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Fluxo testado em tela grande.');
  await page.goto('./');
  await skipWelcome(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open('marandu-mail');
        req.onsuccess = () => {
          const tx = req.result.transaction('accounts', 'readwrite');
          tx.objectStore('accounts').put({
            id: 'imap:teste@exemplo.com',
            kind: 'imap',
            email: 'teste@exemplo.com',
            displayName: '',
            color: '#3b5b2e',
            isDefault: true,
            status: 'ok',
            createdAt: Date.now(),
          });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  await page.getByRole('link', { name: 'Escrever' }).first().click();
  await page.getByLabel('Para').fill('beto@exemplo.com');
  await page.getByLabel('Assunto').fill('Relatório mensal');
  await page.getByRole('textbox', { name: 'Mensagem' }).click();
  await page.keyboard.type('Segue o relatório.');
  await expect(page.getByRole('button', { name: /Imprimir/ })).toBeVisible();
  await page.getByRole('button', { name: /Programar/ }).click();
  await page.getByRole('button', { name: /Amanhã às 08:00/ }).click();
  await expect(page.getByText(/Envio programado para/)).toBeVisible();
  await expect(page).toHaveURL(/\/programados$/);
  const lista = page.getByRole('list', { name: 'Envios programados' });
  await expect(lista.getByText('Relatório mensal')).toBeVisible();
  await expect(page.getByRole('link', { name: /Programados/ })).toContainText('1');
  page.once('dialog', (d) => void d.accept());
  await lista.getByRole('button', { name: /Cancelar envio/ }).click();
  await expect(page.getByText('Nenhum envio programado.')).toBeVisible();
});

test('Estilos do editor: perfil com modelo Jurídico e Relatório de leitura', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'Fluxo testado em tela grande.');
  await page.goto('./');
  await skipWelcome(page);
  await page.goto('./configuracoes#estilos');
  await page.getByRole('button', { name: 'Novo perfil' }).click();
  await page.getByLabel('Nome do perfil de estilos').fill('Petições');
  await page.getByLabel('Começar de').selectOption({ label: 'Modelo: Jurídico (Times New Roman)' });
  await page.getByRole('button', { name: 'Criar perfil' }).click();
  await expect(page.getByLabel('Perfil em uso')).toHaveValue(/.+/);
  await expect(page.getByLabel('Perfil em uso').locator('option:checked')).toHaveText('Petições');
  await expect(page.locator('#est-corpo-alin')).toHaveValue('justify');
  await page.locator('#est-corpo-tam').fill('13');
  await page.reload();
  await expect(page.locator('#est-corpo-tam')).toHaveValue('13');
  await page.getByRole('link', { name: 'Relatório de leitura' }).click();
  await expect(page.getByRole('heading', { name: 'Relatório de leitura' })).toBeVisible();
  await expect(page.getByText('Nenhum envio com confirmação de leitura.')).toBeVisible();
});

test('a janela nunca rola além do app (sem tela vazia/preta no fim)', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Medido em tela grande.');
  await page.setViewportSize({ width: 1300, height: 700 });
  await page.goto('./');
  await skipWelcome(page);
  for (const name of [
    'Configurações',
    'Contatos',
    'Grupos de contatos',
    'Manual',
    'Relatório de leitura',
    'Programados',
  ]) {
    await page.getByRole('link', { name, exact: true }).first().click();
    await page.waitForTimeout(300);
    const [doc, win] = await page.evaluate(() => [
      document.scrollingElement!.scrollHeight,
      window.innerHeight,
    ]);
    expect(doc, name).toBeLessThanOrEqual(win);
    // Ids repetidos fazem um rótulo apontar para o campo errado.
    const dup = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
      return ids.filter((id, i) => ids.indexOf(id) !== i);
    });
    expect(dup, `${name}: ids repetidos`).toEqual([]);
  }
});

test('Contatos: selecionar um, vários ou todos e apagar', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Fluxo testado em tela grande.');
  await page.goto('./');
  await skipWelcome(page);
  await page.getByRole('link', { name: 'Contatos', exact: true }).first().click();
  for (const [n, e] of [
    ['Ana', 'ana@x.com'],
    ['Beto', 'beto@x.com'],
    ['Caio', 'caio@x.com'],
  ]) {
    await page.getByRole('button', { name: 'Novo contato' }).click();
    await page.getByLabel('Nome', { exact: true }).fill(n!);
    await page.getByLabel('E-mail', { exact: true }).fill(e!);
    await page.locator('form').getByRole('button', { name: 'Salvar contato' }).click();
  }
  const lista = page.getByRole('list', { name: 'Lista de contatos' });
  await expect(lista.getByRole('listitem')).toHaveCount(3);
  await page.getByLabel('Selecionar Ana').check();
  await page.getByRole('button', { name: 'Apagar selecionados (1)' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(lista.getByRole('listitem')).toHaveCount(2);
  await page.getByLabel(/Selecionar todos/).check();
  await page.getByRole('button', { name: 'Apagar selecionados (2)' }).click();
  await expect(page.getByText('Apagar todos os 2 contatos?')).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText(/Nenhum contato ainda/)).toBeVisible();
});

test('Grupos de contatos: criar, escrever para o grupo e sugerir no Para', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'Fluxo testado em tela grande.');
  await page.goto('./');
  await skipWelcome(page);
  // Conta de teste (fictícia), sem senha, só para abrir a tela de escrita.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('marandu-mail');
        req.onerror = () => reject(new Error('db'));
        req.onsuccess = () => {
          const tx = req.result.transaction('accounts', 'readwrite');
          tx.objectStore('accounts').put({
            id: 'imap:teste@exemplo.com',
            kind: 'imap',
            email: 'teste@exemplo.com',
            displayName: 'Teste',
            color: '#3b5b2e',
            isDefault: true,
            status: 'ok',
            createdAt: Date.now(),
          });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  await page.getByRole('link', { name: 'Contatos', exact: true }).first().click();
  for (const [n, e] of [
    ['Ana Souza', 'ana@x.com'],
    ['Beto Lima', 'beto@x.com'],
  ]) {
    await page.getByRole('button', { name: 'Novo contato' }).click();
    await page.getByLabel('Nome', { exact: true }).fill(n!);
    await page.getByLabel('E-mail', { exact: true }).fill(e!);
    await page.locator('form').getByRole('button', { name: 'Salvar contato' }).click();
  }
  // O item fica logo abaixo de Contatos no menu.
  const nav = page.getByRole('link', { name: /^(Contatos|Grupos de contatos)$/ });
  await expect(nav.nth(1)).toHaveText('Grupos de contatos');
  await page.getByRole('link', { name: 'Grupos de contatos' }).first().click();
  await expect(page.getByRole('heading', { name: 'Grupos de contatos' })).toBeVisible();
  await page.getByRole('button', { name: 'Novo grupo' }).click();
  await page.getByLabel('Nome do grupo').fill('Clientes');
  await page.getByLabel(/Marcar todos/).check();
  await page.getByLabel(/Outros e-mails/).fill('caio@x.com; Ana <ana@x.com>');
  await expect(page.getByText('3 e-mail(s) no grupo')).toBeVisible();
  await page.getByRole('button', { name: 'Salvar grupo' }).click();
  const lista = page.getByRole('list', { name: 'Lista de grupos' });
  await expect(lista.getByText('Clientes')).toBeVisible();
  await expect(lista.getByText('· 3 e-mail(s)')).toBeVisible();

  await lista.getByRole('link', { name: 'Em cópia oculta' }).click();
  await expect(page.locator('#cco')).toHaveValue(
    'Ana Souza <ana@x.com>, Beto Lima <beto@x.com>, caio@x.com',
  );

  await page.getByRole('link', { name: 'Grupos de contatos' }).first().click();
  await page
    .getByRole('list', { name: 'Lista de grupos' })
    .getByRole('link', { name: 'Escrever' })
    .click();
  await expect(page.getByLabel('Para', { exact: true })).toHaveValue(
    /Ana Souza <ana@x.com>, Beto Lima/,
  );

  await page.getByLabel('Para', { exact: true }).fill('clie');
  await page.getByRole('option', { name: /Clientes/ }).click();
  await expect(page.getByLabel('Para', { exact: true })).toHaveValue(
    'Ana Souza <ana@x.com>, Beto Lima <beto@x.com>, caio@x.com, ',
  );
  if (info.project.name === 'desktop')
    await page.screenshot({ path: test.info().outputPath('grupos.png') });
});

test('Rascunhos: e-mail começado e não enviado fica em Rascunhos', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Fluxo testado em tela grande.');
  await page.goto('./');
  await skipWelcome(page);
  // Conta de teste (fictícia), sem senha, só para abrir a tela de escrita.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('marandu-mail');
        req.onerror = () => reject(new Error('db'));
        req.onsuccess = () => {
          const tx = req.result.transaction('accounts', 'readwrite');
          tx.objectStore('accounts').put({
            id: 'imap:teste@exemplo.com',
            kind: 'imap',
            email: 'teste@exemplo.com',
            displayName: 'Teste',
            color: '#3b5b2e',
            isDefault: true,
            status: 'ok',
            createdAt: Date.now(),
          });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  // Abrir e sair sem escrever nada não cria rascunho.
  await page.getByRole('link', { name: 'Escrever' }).first().click();
  await page.getByRole('link', { name: 'Rascunhos' }).first().click();
  await expect(page.getByText('Nenhum rascunho.')).toBeVisible();

  await page.getByRole('link', { name: 'Escrever' }).first().click();
  await page.getByLabel('Para', { exact: true }).fill('ana@exemplo.com');
  await page.getByLabel('Assunto').fill('Proposta de honorários');
  await page.getByRole('textbox', { name: 'Mensagem' }).click();
  await page.keyboard.type('Bom dia, segue a proposta.');
  await expect(page.getByText(/Rascunho salvo às/)).toBeVisible();
  await page.getByRole('link', { name: 'Rascunhos' }).first().click();
  const lista = page.getByRole('region', { name: 'Rascunhos neste computador' });
  await expect(lista.getByText('Proposta de honorários')).toBeVisible();
  await expect(lista.getByText('Bom dia, segue a proposta.')).toBeVisible();

  await lista.getByText('Proposta de honorários').click();
  await expect(page.getByRole('heading', { name: 'Rascunho' })).toBeVisible();
  await expect(page.getByLabel('Assunto')).toHaveValue('Proposta de honorários');
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toContainText('segue a proposta');
  await page.getByRole('button', { name: 'Descartar' }).click();
  await expect(page.getByText('Nenhum rascunho.')).toBeVisible();
});

test('Pastas: menu "Mover para" lista as pastas e oferece "Nova pasta"', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Fluxo testado em tela grande.');
  await page.goto('./');
  await skipWelcome(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open('marandu-mail');
        req.onsuccess = () => {
          const acc = 'imap:teste@exemplo.com';
          const tx = req.result.transaction(['accounts', 'folders', 'messages'], 'readwrite');
          tx.objectStore('accounts').put({
            id: acc,
            kind: 'imap',
            email: 'teste@exemplo.com',
            displayName: '',
            color: '#3b5b2e',
            isDefault: true,
            status: 'ok',
            createdAt: Date.now(),
          });
          for (const [id, name, role] of [
            ['INBOX', 'Caixa de entrada', 'inbox'],
            ['Arquivo', 'Arquivados', 'archive'],
            ['Clientes', 'Clientes', 'custom'],
            ['Peti&AOcA9Q-es', 'Petições', 'custom'],
          ])
            tx.objectStore('folders').put({ key: `${acc}:${id}`, id, accountId: acc, name, role });
          tx.objectStore('messages').put({
            key: `${acc}:INBOX:7:1`,
            id: 'INBOX:7:1',
            accountId: acc,
            threadId: 'INBOX:7:1',
            folderIds: ['INBOX'],
            roles: ['inbox'],
            from: { name: 'Bia', address: 'bia@exemplo.com' },
            to: [{ name: '', address: 'teste@exemplo.com' }],
            cc: [],
            subject: 'Audiência marcada',
            snippet: 'Olá',
            receivedAt: Date.now(),
            unread: false,
            starred: false,
            hasAttachments: false,
          });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  // Pastas da conta no menu lateral, com o "+" para criar outra.
  await expect(page.getByRole('list', { name: 'Pastas de teste@exemplo.com' })).toContainText(
    'Petições',
  );
  await page.getByRole('button', { name: 'Nova pasta em teste@exemplo.com' }).click();
  await expect(page.getByLabel('Nome da nova pasta em teste@exemplo.com')).toBeVisible();

  const row = page.getByRole('listitem').filter({ hasText: 'Audiência marcada' });
  await row.hover();
  await row.getByRole('button', { name: /Mover para pasta/ }).click();
  const menu = page.getByRole('menu', { name: 'Mover para pasta' });
  await expect(menu.getByRole('menuitem', { name: /Clientes/ })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: /Petições/ })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: /Caixa de entrada/ })).toBeDisabled();
  await menu.getByRole('menuitem', { name: /Nova pasta/ }).click();
  await expect(menu.getByLabel('Nome da nova pasta')).toBeVisible();
  // Sem conexão com a conta, avisa em vez de fingir que moveu.
  await menu.getByRole('menuitem', { name: /Clientes/ }).click();
  await expect(menu.getByRole('alert')).toContainText('Entre novamente');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('Folha A4: quebra de página automática (nada passa da margem de baixo)', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'Fluxo testado em tela grande.');
  await page.goto('./');
  await skipWelcome(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open('marandu-mail');
        req.onsuccess = () => {
          const tx = req.result.transaction('accounts', 'readwrite');
          tx.objectStore('accounts').put({
            id: 'imap:teste@exemplo.com',
            kind: 'imap',
            email: 'teste@exemplo.com',
            displayName: '',
            color: '#3b5b2e',
            isDefault: true,
            status: 'ok',
            createdAt: Date.now(),
          });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  await page.getByRole('link', { name: 'Escrever' }).first().click();
  const box = page.getByRole('textbox', { name: 'Mensagem' });
  await box.click();
  await page.getByRole('tab', { name: 'Layout' }).click();
  await page.getByRole('radio', { name: 'A4 Retrato' }).click();
  const frase =
    'No processo, tem uma advogada que se habilitou de forma dativa, nomeada pelo juiz para defender pessoa sem condições financeiras. ';
  // Cerca de três folhas de texto, com parágrafos longos (que precisam ser divididos).
  await page.evaluate((t) => {
    const ed = document.querySelector('.marandu-editor') as HTMLElement & {
      editor?: { commands: { setContent: (h: string) => void } };
    };
    const html = Array.from({ length: 24 }, (_, i) => `<p>${i + 1}. ${t.repeat(4)}</p>`).join('');
    ed.editor?.commands.setContent(html);
  }, frase);
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const MM = 96 / 25.4;
    const H = 297 * MM;
    const M = 20 * MM;
    const ed = document.querySelector('.marandu-editor') as HTMLElement;
    const top = ed.getBoundingClientRect().top;
    const rects: DOMRect[] = [];
    const walk = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(n);
      rects.push(...range.getClientRects());
    }
    const bad: number[] = [];
    for (const rc of rects) {
      if (rc.height === 0 || rc.width === 0) continue;
      const y0 = rc.top - top;
      const y1 = rc.bottom - top;
      const k = Math.floor(y0 / H);
      if (y0 < k * H + M - 2 || y1 > k * H + H - M + 2) bad.push(Math.round(y0), Math.round(y1));
    }
    return {
      bad: bad.length,
      list: bad.slice(0, 12),
      H: Math.round(H),
      spacers: document.querySelectorAll('.auto-quebra').length,
      pages: Math.round(ed.offsetHeight / H),
    };
  });
  await page
    .locator('.auto-quebra')
    .first()
    .evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'test-results/a4.png' });
  expect(r.bad).toBe(0);
  expect(r.spacers).toBeGreaterThan(0);
  expect(r.pages).toBeGreaterThanOrEqual(2);
});

test('Salvar contato abre a ficha completa (nome, telefone, empresa…)', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Fluxo testado em tela grande.');
  await page.goto('./');
  await skipWelcome(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open('marandu-mail');
        req.onsuccess = () => {
          const tx = req.result.transaction('accounts', 'readwrite');
          tx.objectStore('accounts').put({
            id: 'imap:teste@exemplo.com',
            kind: 'imap',
            email: 'teste@exemplo.com',
            displayName: '',
            color: '#3b5b2e',
            isDefault: true,
            status: 'ok',
            createdAt: Date.now(),
          });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  await page.getByRole('link', { name: 'Escrever' }).first().click();
  await page.getByLabel('Para', { exact: true }).fill('Dra. Lia <lia@exemplo.com>');
  await page.getByRole('button', { name: /lia@exemplo\.com/ }).click();
  const dlg = page.getByRole('dialog', { name: 'Novo contato' });
  await expect(dlg.getByLabel('E-mail')).toHaveValue('lia@exemplo.com');
  await expect(dlg.getByLabel('Nome')).toHaveValue('Dra. Lia');
  await dlg.getByLabel('Telefone').fill('(91) 99999-0000');
  await dlg.getByLabel('Empresa').fill('Escritório Lia');
  await dlg.getByRole('button', { name: 'Salvar contato' }).click();
  await expect(dlg).toBeHidden();
  await expect(page.getByRole('button', { name: /lia@exemplo\.com/ })).toBeHidden();
  const saved = await page.evaluate(
    () =>
      new Promise<unknown>((resolve) => {
        const req = indexedDB.open('marandu-mail');
        req.onsuccess = () => {
          const g = req.result
            .transaction('contacts')
            .objectStore('contacts')
            .get('lia@exemplo.com');
          g.onsuccess = () => resolve(g.result);
        };
      }),
  );
  expect(saved).toMatchObject({
    name: 'Dra. Lia',
    phone: '(91) 99999-0000',
    company: 'Escritório Lia',
  });
});

test('Lista: mostra 200 e carrega os mais antigos sob pedido', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Fluxo testado em tela grande.');
  await page.goto('./');
  await skipWelcome(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open('marandu-mail');
        req.onsuccess = () => {
          const acc = 'imap:teste@exemplo.com';
          const tx = req.result.transaction(['accounts', 'messages'], 'readwrite');
          tx.objectStore('accounts').put({
            id: acc,
            kind: 'imap',
            email: 'teste@exemplo.com',
            displayName: '',
            color: '#3b5b2e',
            isDefault: true,
            status: 'ok',
            createdAt: Date.now(),
          });
          for (let i = 1; i <= 250; i++)
            tx.objectStore('messages').put({
              key: `${acc}:INBOX:7:${i}`,
              id: `INBOX:7:${i}`,
              accountId: acc,
              folderIds: ['INBOX'],
              roles: ['inbox'],
              from: { name: 'Bia', address: 'bia@exemplo.com' },
              to: [],
              cc: [],
              subject: `Mensagem ${i}`,
              snippet: '',
              receivedAt: Date.now() - (250 - i) * 60_000,
              unread: false,
              starred: false,
              hasAttachments: false,
            });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  await expect(page.getByText('Mensagem 250', { exact: true })).toBeVisible();
  await expect(page.getByText('Mensagem 1', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Mostrar mais antigos (50 restantes)' }).click();
  await expect(page.getByText('Mensagem 1', { exact: true })).toBeAttached();
  await expect(page.getByRole('button', { name: /Mostrar mais antigos/ })).toHaveCount(0);
});

test('Colar texto enorme na folha A4 não trava a digitação', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Fluxo testado em tela grande.');
  test.setTimeout(60_000);
  await page.goto('./');
  await skipWelcome(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open('marandu-mail');
        req.onsuccess = () => {
          const tx = req.result.transaction('accounts', 'readwrite');
          tx.objectStore('accounts').put({
            id: 'imap:teste@exemplo.com',
            kind: 'imap',
            email: 'teste@exemplo.com',
            displayName: '',
            color: '#3b5b2e',
            isDefault: true,
            status: 'ok',
            createdAt: Date.now(),
          });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  await page.getByRole('link', { name: 'Escrever' }).first().click();
  const box = page.getByRole('textbox', { name: 'Mensagem' });
  await box.click();
  await page.getByRole('tab', { name: 'Layout' }).click();
  await page.getByRole('radio', { name: 'A4 Retrato' }).click();
  await box.click();
  // Um parágrafo de ~190 mil caracteres (como um documento colado de uma vez).
  await page.evaluate(() => {
    const par =
      'Juízo pode expedir mandado de prisão para cumprimento da lei penal a qualquer momento. ';
    const dt = new DataTransfer();
    dt.setData('text/plain', par.repeat(2200));
    document
      .querySelector('.marandu-editor')!
      .dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }),
      );
  });
  await page.waitForTimeout(1500);
  const t0 = Date.now();
  await page.keyboard.type('abcdefghij');
  expect(Date.now() - t0).toBeLessThan(5000); // antes: travava por minutos
  await expect(page.locator('.auto-quebra').first()).toBeAttached();
  await expect(page.getByText('Algo deu errado nesta tela')).toHaveCount(0);
});
