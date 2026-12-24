const fs = require('node:fs');
const path = require('node:path');

const names = ['EULA', 'PRIVACY', 'ACCESSIBILITY', 'SECURITY'];
const locales = ['pt-BR', 'en', 'es'];

function readNotices(directory) {
  const notices = Object.fromEntries(locales.map(locale => [locale, {}]));
  for (const name of names) {
    const text = fs.readFileSync(path.join(directory, name + '.md'), 'utf8').replace(/\r\n/g, '\n');
    const sections = [...text.matchAll(/^<!-- (pt-BR|en|es) -->\n## ([^\n]+)\n([\s\S]*?)(?=^<!-- |$(?![\s\S]))/gm)];
    if (sections.length !== locales.length || new Set(sections.map(section => section[1])).size !== locales.length) {
      throw Error('Distribution notice must have one section per language: ' + name);
    }
    for (const [, locale, title, body] of sections) {
      const paragraphs = body.trim().split(/\n\n+/).filter(Boolean);
      if (paragraphs.length < 2) throw Error('Empty notice section: ' + name + ' ' + locale);
      notices[locale][name] = { title, paragraphs };
    }
  }
  return notices;
}

module.exports = { readNotices, names };
