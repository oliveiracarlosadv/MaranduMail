// GitHub Pages não tem reescrita de rotas: copia index.html para 404.html
// para que links diretos (ex.: /MaranduMail/configuracoes) abram o app.
import { copyFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist';
copyFileSync(join(dir, 'index.html'), join(dir, '404.html'));
console.log(`404.html criado em ${dir}`);
