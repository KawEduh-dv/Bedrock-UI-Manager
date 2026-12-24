// Guias de uso de docs/*.md como entradas da Biblioteca. O Markdown desses guias é simples:
// título (#), parágrafos, seções (##) e listas numeradas ou com hífen. O texto sai limpo, sem
// negrito, crases nem links, porque a Biblioteca mostra texto puro.
const plain = text =>
  text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
const slug = file =>
  file
    .split('/')
    .at(-1)
    .replace(/\.md$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');

/**
 * Converte um guia em Markdown numa entrada da Biblioteca.
 * O primeiro parágrafo é a descrição; o resto da abertura vira uma seção sem título, e cada seção
 * guarda parágrafos e itens de lista.
 * @param {string} file Caminho do guia, usado no id e na origem (por exemplo '../docs/GUIA.md').
 * @param {string} markdown Texto do guia.
 * @returns {{id: string, name: string, category: 'overview', section: 'recipe', description: string,
 *   sections: {title: string, paragraphs: string[], list: string[]}[], provenance: string,
 *   compatibility: 'unknown'}}
 * @example parseUserGuide('../docs/A.md', '# Título\n\nIntro.\n\n## Passo\n\n1. Abra o menu.')
 *   // { name: 'Título', description: 'Intro.', sections: [{ title: 'Passo', list: ['Abra o menu.'] }] }
 * @example userGuideEntries(import.meta.glob('../docs/*.md', { query: '?raw', import: 'default', eager: true }))
 * Aviso: só reconhece o Markdown usado nos guias; tabelas, imagens e blocos de código não são tratados.
 */
export function parseUserGuide(file, markdown) {
  const intro = [],
    sections = [];
  let name = '',
    current = null,
    block = [];
  const flush = () => {
    if (!block.length) return;
    const text = plain(block.join(' '));
    block = [];
    if (!text) return;
    if (current) current.paragraphs.push(text);
    else intro.push(text);
  };
  for (const line of String(markdown).replace(/\r/g, '').split('\n')) {
    const heading = /^(#{1,6})\s+(.+)/.exec(line),
      item = /^\s*(?:\d+[.)]|[-*])\s+(.+)/.exec(line);
    if (heading) {
      flush();
      if (heading[1].length === 1 && !name) name = plain(heading[2]);
      else sections.push((current = { title: plain(heading[2]), paragraphs: [], list: [] }));
    } else if (item) {
      flush();
      const text = plain(item[1]);
      if (current) current.list.push(text);
      else intro.push(text);
    } else if (!line.trim()) flush();
    else if (/^\s{2,}\S/.test(line) && current?.list.length && !block.length)
      current.list[current.list.length - 1] = plain(current.list.at(-1) + ' ' + line);
    else block.push(line);
  }
  flush();
  // O primeiro parágrafo da abertura é a descrição; o resto da abertura vira uma seção sem título.
  if (intro.length > 1) sections.unshift({ title: '', paragraphs: intro.splice(1), list: [] });
  return {
    id: 'guide:doc-' + slug(file),
    name: name || slug(file),
    category: 'overview',
    section: 'recipe',
    description: intro[0] || '',
    sections,
    provenance: 'docs/' + file.split('/').at(-1),
    compatibility: 'unknown',
  };
}

/**
 * Entradas da Biblioteca para todos os guias recebidos, em ordem de nome de arquivo.
 * @param {Record<string, string>} files Caminho do guia para o texto em Markdown.
 * @returns {ReturnType<typeof parseUserGuide>[]}
 * @example userGuideEntries({ '../docs/A.md': '# A\n\nIntro.' }) // [{ id: 'guide:doc-a', ... }]
 * @example userGuideEntries({}) // []
 * Aviso: os guias estão só em português; no modo English o texto passa pelo dicionário da interface.
 */
export function userGuideEntries(files) {
  return Object.keys(files || {})
    .sort()
    .map(file => parseUserGuide(file, files[file]));
}
