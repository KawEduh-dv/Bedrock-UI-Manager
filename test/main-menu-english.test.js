// BIB-26: com a interface em inglês o menu principal mostrava "Ferramentas", porque faltava a chave
// no dicionário. Cada rótulo do menu principal tem de sair traduzido.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { InterfaceLanguage } from '../src/i18n.js';
import { repositoryRoot } from './environment.js';

const english = text => InterfaceLanguage.prototype.t.call({ locale: 'en' }, text);

test('todo rótulo do menu principal sai em inglês', async () => {
  const source = await readFile(path.join(repositoryRoot, 'src', 'workspace-chrome.js'), 'utf8');
  const block = source.slice(source.indexOf("'Menu principal'"));
  const list = block.slice(0, block.indexOf('])'));
  const labels = [...list.matchAll(/\['([^']+)', '[a-z]+'\]/g)].map(([, label]) => label);
  assert.deepEqual(labels, ['Arquivo', 'Editar', 'Exibir', 'Ferramentas', 'Recursos', 'Ajuda']);
  const untranslated = labels.filter(label => english(label) === label);
  assert.deepEqual(untranslated, []);
  assert.equal(english('Ferramentas'), 'Tools');
});
