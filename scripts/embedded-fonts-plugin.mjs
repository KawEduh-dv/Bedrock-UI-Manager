// BEDROCK_UI_EMBED_FONTS=1 embute Seven, Five e Ten no build, só para uso pessoal (DECISOES.md, D25).
// Sem a variável, o módulo fica vazio e as fontes nem entram no grafo do Vite: nada aponta para elas.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const id = 'virtual:embedded-fonts';
const resolved = '\0' + id;
const stylesheet = path.join(root, 'src', 'embedded-fonts.css');

export function embeddedFonts({ env = process.env } = {}) {
  return {
    name: 'bedrock-embedded-fonts',
    resolveId: source => (source === id ? resolved : null),
    load(source) {
      if (source !== resolved) return null;
      if (env.BEDROCK_UI_EMBED_FONTS !== '1') return 'export {};';
      const required = [...fs.readFileSync(stylesheet, 'utf8').matchAll(/url\('\.\/([^']+)'\)/g)].map(
        match => match[1],
      );
      const missing = required.filter(file => !fs.existsSync(path.join(root, 'src', file)));
      if (missing.length)
        this.error(
          `BEDROCK_UI_EMBED_FONTS=1 precisa de ${missing.map(file => 'src/' + file).join(', ')}. Coloque suas cópias lá ou rode o build sem a variável.`,
        );
      return `import ${JSON.stringify(stylesheet.replaceAll('\\', '/'))};`;
    },
  };
}
