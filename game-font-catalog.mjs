// Fontes que a prévia usa para imitar o jogo. Elas têm direitos autorais e não entram na distribuição
// (DECISOES.md, D25): quem as fornece é a pessoa. O processo principal e o navegador usam esta lista.
export const gameFonts = [
  { family: 'MinecraftSeven', label: 'Minecraft Seven' },
  { family: 'MinecraftFive', label: 'Minecraft Five' },
  { family: 'MinecraftTen', label: 'Minecraft Ten' },
];
export const fontExtensions = ['ttf', 'otf', 'woff', 'woff2'];

const known = /minecraft(seven|five|ten)/;
const normalized = text =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

// Os nomes gravados na fonte valem mais que o nome do arquivo, que a pessoa pode ter trocado.
export function recognizeGameFont({ file = '', names = {} } = {}) {
  for (const candidate of [names[1], names[4], names[6], (names[16] || '') + (names[17] || ''), file]) {
    const match = candidate && known.exec(normalized(candidate));
    if (match) return 'Minecraft' + match[1][0].toUpperCase() + match[1].slice(1);
  }
  return null;
}
