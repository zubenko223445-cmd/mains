import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { categories, initial } from './market-seed.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, 'public');
const games = JSON.parse(fs.readFileSync(path.join(root, 'games.json'), 'utf8'));
fs.mkdirSync(output, { recursive: true });
for (const file of ['index.html', 'styles.css', 'design.css', 'app.js', 'seller-workspace.js', 'game-listing-fields.js', 'BRAND-BOOK.md', 'assets', 'brand']) {
  fs.cpSync(path.join(root, file), path.join(output, file), { recursive: true });
}
fs.writeFileSync(path.join(output, 'deployment.js'), 'export const preview = true;\n');
fs.writeFileSync(path.join(output, 'catalog-preview.json'), JSON.stringify({
  games, categories, ...initial(games), listings: []
}));
