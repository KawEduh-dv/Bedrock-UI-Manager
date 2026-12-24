import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// REV2-animacoes-3: os rótulos fixos novos da frente de animações (diálogo de criação, atraso, espera,
// renomear e Passo UV) também aparecem em inglês. A tradução da interface troca o texto exato.
const english = JSON.parse(fs.readFileSync(new URL('../src/i18n/app.en.json', import.meta.url), 'utf8'));
const sources = ['animation-workspace.js', 'sprite-inspector.js']
  .map(file => fs.readFileSync(new URL('../src/' + file, import.meta.url), 'utf8'))
  .join('\n');
const labels = [
  'Valor inicial (De)',
  'Valor final (Para)',
  'Curva (easing)',
  'Atraso antes de começar',
  'Atraso antes de começar (s)',
  'Espera (wait)',
  'Esperar até este keyframe',
  'Animar até este keyframe',
  'Novo nome da animação',
  'Renomear animação',
  'Selecione uma faixa.',
  'Use um número igual ou maior que 0.',
  'Selecione um controle antes de aplicar uma animação existente.',
  'Este arquivo é protegido; duplique a animação para mudar o nome.',
];

test('rótulos fixos novos de animação têm tradução em inglês', () => {
  for (const label of labels) assert.ok(sources.includes("'" + label + "'"), 'rótulo não usado: ' + label);
  assert.deepEqual(
    labels.filter(label => typeof english[label] !== 'string' || !english[label].trim()),
    [],
  );
});
