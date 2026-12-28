#!/usr/bin/env node
/**
 * Garde de publication du pack légal : refuse la publication tant que les
 * textes juridiques contiennent des marqueurs « À ... » non renseignés.
 * Usage : `npm run legal:check` (ou `node scripts/legal-check.mjs <fichiers...>`).
 * Exemple CI : exécuter ce script avant tout build de publication sur les stores.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const DEFAULT_FILES = [
  'src/features/settings/legalIdentity.ts',
  'src/features/settings/legalDocuments.ts',
  'app/(family)/settings-pages/sales.tsx',
];
const PLACEHOLDER = /À compléter|À renseigner|À rédiger|\[À COMPLÉTER/gi;

const files = process.argv.slice(2).map((arg) => resolve(arg));
const targets = files.length > 0 ? files : DEFAULT_FILES.map((file) => resolve(ROOT, file));

let remaining = 0;
for (const file of targets) {
  let content;
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    remaining += 1;
    console.error(`${file}: fichier juridique introuvable.`);
    continue;
  }
  const lines = content.split('\n');
  lines.forEach((line, index) => {
    // Les commentaires documentent la procédure ; seuls les textes affichés comptent.
    if (/^\s*(\/\/|#|\*|\/\*)/.test(line)) return;
    if (PLACEHOLDER.test(line)) {
      remaining += 1;
      console.error(`${file}:${index + 1}: ${line.trim().slice(0, 160)}`);
    }
    PLACEHOLDER.lastIndex = 0;
  });
}

if (remaining > 0) {
  console.error(`\nPack légal incomplet : ${remaining} mention(s) « À ... » restante(s).`);
  console.error('Renseignez src/features/settings/legalIdentity.ts puis relancez ce script.');
  process.exit(1);
}
console.log('Pack légal : aucune mention « À ... » restante.');
