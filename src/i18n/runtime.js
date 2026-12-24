const placeholders = /\{([a-zA-Z][\w]*)\}/g;
const templates = new WeakMap();
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function compile(catalogue) {
  const prefixes = new Map();
  const suffixes = new Map();
  for (const [source, translated] of Object.entries(catalogue)) {
    const matches = [...source.matchAll(placeholders)];
    if (!matches.length || matches.length > 6 || source.includes('\n')) continue;
    const prefix = source.slice(0, matches[0].index);
    const last = matches.at(-1);
    const suffix = source.slice(last.index + last[0].length);
    if ((prefix.length < 4 && suffix.length < 6) || !matches.every(m => translated.includes(m[0]))) continue;
    let start = 0;
    const fragments = matches.map(match => {
      const literal = source.slice(start, match.index);
      start = match.index + match[0].length;
      return escape(literal) + '(.+?)';
    });
    const pattern = new RegExp('^' + fragments.join('') + escape(source.slice(start)) + '$', 'u');
    const index = prefix.length >= 4 ? prefixes : suffixes;
    const key = prefix.length >= 4 ? prefix.slice(0, 4) : suffix.slice(-4);
    const entries = index.get(key) || [];
    entries.push({
      pattern,
      matches,
      translated,
      specificity: source.length - matches.reduce((size, match) => size + match[0].length, 0),
    });
    index.set(key, entries);
  }
  for (const index of [prefixes, suffixes]) {
    for (const entries of index.values()) entries.sort((a, b) => b.specificity - a.specificity);
  }
  return { prefixes, suffixes };
}

export function catalogueText(catalogue, text, dynamic = true) {
  if (!catalogue) return null;
  if (Object.hasOwn(catalogue, text)) return catalogue[text];
  if (!dynamic || text.length > 1200) return null;
  if (!templates.has(catalogue)) templates.set(catalogue, compile(catalogue));
  const { prefixes, suffixes } = templates.get(catalogue);
  for (const entries of [prefixes.get(text.slice(0, 4)), suffixes.get(text.slice(-4))]) {
    if (!entries) continue;
    for (const entry of entries) {
      const match = entry.pattern.exec(text);
      if (!match) continue;
      const values = new Map(entry.matches.map((m, i) => [m[1], match[i + 1]]));
      return entry.translated.replace(placeholders, (token, key) => values.get(key) ?? token);
    }
  }
  if (text.includes(' · ')) {
    const parts = text.split(' · ');
    const translated = parts.map(part => catalogueText(catalogue, part) ?? part);
    if (translated.some((part, index) => part !== parts[index])) return translated.join(' · ');
  }
  return null;
}

export function localeForLanguage(setting, languages = [], labels) {
  if (Object.hasOwn(labels, setting)) return setting;
  for (const value of languages) {
    const language = value.toLowerCase().split(/[-_]/)[0];
    const locale = language === 'pt' ? 'pt-BR' : language;
    if (Object.hasOwn(labels, locale)) return locale;
  }
  return 'en';
}
