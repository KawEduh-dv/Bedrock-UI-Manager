import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// ANIM-29: o guia mandava usar o botão Sair de Animações, que a barra da timeline esconde.
// A saída real é a aba Design ou o menu da régua de tempo. Desde a ANIM-37 as duas passam por leave(),
// que pergunta antes de descartar uma spritesheet ainda não gravada.
const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('o guia indica as saídas que existem na interface', () => {
  const guide = read('docs/ANIMATION_INSPECTOR_GUIDE.md'),
    paragraphs = guide.split(/\n\s*\n/).filter(p => p.includes('Sair de Animações'));
  assert.ok(paragraphs.length, 'o guia não explica como sair de Animações');
  for (const paragraph of paragraphs) {
    assert.match(paragraph, /aba \*\*Design\*\*/, 'parágrafo sem a aba Design: ' + paragraph);
    assert.match(paragraph, /régua/, 'parágrafo sem o menu da régua: ' + paragraph);
  }
});

test('as saídas citadas no guia existem, e o botão da barra continua oculto', () => {
  const app = read('src/app.js'),
    workspace = read('src/animation-workspace.js');
  assert.match(app, /button\('Design', \(\) => \{\s*if \(animationTools\.active\) animationTools\.leave\(\);/);
  const ruler = workspace.slice(workspace.indexOf('  timelineMenu(event) {'));
  assert.match(ruler.slice(0, ruler.indexOf('\n  }\n')), /\['Sair de Animações', \(\) => this\.leave\(\)\]/);
  assert.match(workspace, /if \(label === 'Sair de Animações'\) \{\s*b\.hidden = true;/);
});
