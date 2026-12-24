import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { catalogueText, localeForLanguage } from '../src/i18n/runtime.js';
import labels from '../src/i18n/locales.json' with { type: 'json' };
import { normalizeSettings } from '../src/settings.js';

const advancedLocales = ['es', 'fr', 'de', 'it', 'ja', 'pl'];

test('every translated language survives preferences and browser locale selection', () => {
  for (const locale of Object.keys(labels)) {
    assert.equal(normalizeSettings({ language: locale }).language, locale);
    assert.equal(localeForLanguage('auto', ['xy-XY', locale], labels), locale);
    assert.equal(localeForLanguage(locale, ['pt-BR'], labels), locale);
  }
  assert.equal(localeForLanguage('auto', ['xy-XY'], labels), 'en');
});

test('catalogues cover core paths and preserve runtime values', () => {
  const keys = ['Abrir arquivo', 'Verificar atualizações', 'Exportar PNG', 'Idioma do aplicativo'];
  for (const locale of advancedLocales) {
    const catalogue = JSON.parse(readFileSync(new URL(`../src/i18n/app.${locale}.json`, import.meta.url)));
    for (const key of keys) {
      assert.ok(catalogueText(catalogue, key), `${locale}: ${key}`);
      if (locale !== 'es' || key !== 'Exportar PNG') {
        assert.notEqual(catalogueText(catalogue, key), key, `${locale}: ${key}`);
      }
    }
    const counts = catalogueText(catalogue, 'Instalada: v1.26.60.5 · disponível: v1.26.70.1 · atualizada');
    assert.ok(counts?.includes('v1.26.60.5'), locale);
    assert.ok(counts.includes('v1.26.70.1'), locale);
  }
});

test('dynamic messages prioritize specificity and do not rewrite the supplied file name', () => {
  const catalogue = {
    'Salvou {name}': 'Saved {name}',
    'Salvou {name} em {folder}': 'Saved in {folder}: {name}',
    '{count} arquivos alterados': '{count} updated files',
  };
  assert.equal(catalogueText(catalogue, 'Salvou Fechar.json em pack$'), 'Saved in pack$: Fechar.json');
  assert.equal(catalogueText(catalogue, 'ui/inventory_screen.json'), null);
  assert.equal(catalogueText(catalogue, '42 arquivos alterados'), '42 updated files');
});
