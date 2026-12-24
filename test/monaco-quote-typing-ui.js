// Digitação real de uma propriedade nova com sugestões ligadas: as aspas não movem o cursor (DADOS-09).
//
//   node test/monaco-quote-typing-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import { launch, runCases } from './unsaved-work-helpers.js';

const between = '{\n  "namespace": "t",\n\n  "a": {\n    "type": "panel"\n  }\n}\n';
const ready = async (p, name, text, needle) => {
  await p.keyboard.press('Escape');
  await p.evaluate(
    ({ name, text }) => {
      const test = window.studioTest;
      test.settings.set('automaticCompletion', true);
      test.addDocument({ name, text });
    },
    { name, text },
  );
  await p.locator('#code').click({ force: true });
  await p.waitForFunction(() => window.studioTest.editor.workspace?.editor.getModel(), null, { timeout: 60000 });
  await p.waitForTimeout(250);
  await p.evaluate(needle => {
    const editor = window.studioTest.editor.workspace.editor,
      model = editor.getModel();
    editor.setPosition(model.getPositionAt(model.getValue().indexOf(needle) + needle.length));
    editor.focus();
  }, needle);
};
const result = async p => {
  await p.waitForTimeout(350);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(150);
  return p.evaluate(() => {
    const d = window.studioTest.getDocument();
    return { valid: d.valid, text: d.text, data: d.data };
  });
};

await runCases(
  {
    async 'propriedade nova entre duas propriedades, em toda velocidade e fim de linha'() {
      const { p, errors } = await launch('entre');
      let serial = 0;
      for (const [label, text] of [
        ['lf', between],
        ['crlf', between.replaceAll('\n', '\r\n')],
      ])
        for (const delay of [0, 30, 110, 300]) {
          await ready(p, 'q' + ++serial + '.json', text, '"namespace": "t",');
          await p.keyboard.press('Enter');
          await p.keyboard.type('"$k": 7,', { delay });
          const out = await result(p);
          assert.equal(out.valid, true, label + ' ' + delay + ': ' + JSON.stringify(out.text));
          assert.equal(out.data.$k, 7);
          assert.equal(out.data.a.type, 'panel');
          assert.match(out.text, /\n\s*"\$k": 7,\r?\n/, label + ' ' + delay);
        }
      assert.deepEqual(errors, []);
    },
    async 'primeira aspa deixa o cursor depois dela'() {
      const { p } = await launch('cursor');
      await ready(p, 'cursor.json', between, '"namespace": "t",');
      await p.keyboard.press('Enter');
      await p.keyboard.type('"', { delay: 80 });
      await p.waitForTimeout(250);
      const state = await p.evaluate(() => {
        const editor = window.studioTest.editor.workspace.editor,
          position = editor.getPosition(),
          line = editor.getModel().getLineContent(position.lineNumber);
        return { before: line.slice(0, position.column - 1), line };
      });
      assert.equal(state.before.at(-1), '"', JSON.stringify(state));
    },
    async 'fim do objeto, com a sugestão aberta o tempo todo'() {
      const { p, errors } = await launch('fim');
      await ready(p, 'fim.json', '{\n  "namespace": "t",\n  "a": {\n    "type": "panel",\n    "size": [ 1, 2 ]\n  }\n}\n', '[ 1, 2 ]');
      await p.keyboard.type(',');
      await p.keyboard.press('Enter');
      await p.keyboard.type('"$outro": 1', { delay: 60 });
      const out = await result(p);
      assert.equal(out.valid, true, JSON.stringify(out.text));
      assert.equal(out.data.a.$outro, 1);
      assert.deepEqual(errors, []);
    },
    async 'mesma linha, antes de outra propriedade'() {
      const { p, errors } = await launch('linha');
      await ready(p, 'linha.json', '{ "namespace": "t", "main": { "type": "panel", "size": [1, 2] } }\n', '"type": "panel", ');
      await p.keyboard.type('"$k": 3, ', { delay: 60 });
      const out = await result(p);
      assert.equal(out.valid, true, JSON.stringify(out.text));
      assert.equal(out.data.main.$k, 3);
      assert.deepEqual(out.data.main.size, [1, 2]);
      assert.deepEqual(errors, []);
    },
    async 'par de aspas digitado continua pondo o cursor dentro e abrindo sugestões'() {
      const { p, errors } = await launch('par');
      await ready(p, 'par.json', '{"namespace":"edge","main":{"type":"image"\n}}', '"type":"image"');
      await p.keyboard.press('ArrowRight');
      await p.keyboard.type('""', { delay: 100 });
      await p.locator('.suggest-widget.visible').waitFor({ timeout: 10000 });
      const inside = await p.evaluate(() => {
        const test = window.studioTest,
          text = test.editor.state.doc.toString();
        return test.editor.state.selection.main.head === text.indexOf('""') + 1;
      });
      assert.equal(inside, true);
      assert.deepEqual(errors, []);
    },
    async 'com sugestões desligadas nada muda'() {
      const { p, errors } = await launch('desligado');
      await ready(p, 'desligado.json', between, '"namespace": "t",');
      await p.evaluate(() => window.studioTest.settings.set('automaticCompletion', false));
      await p.keyboard.press('Enter');
      await p.keyboard.type('"$k": 7,', { delay: 40 });
      const out = await result(p);
      assert.equal(out.valid, true, JSON.stringify(out.text));
      assert.equal(out.data.$k, 7);
      assert.deepEqual(errors, []);
    },
  },
  'aspas digitadas no código',
);
