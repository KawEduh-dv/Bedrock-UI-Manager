// Entrada do Inspector: conferência do valor (INS-006), prévia igual ao JSON (INS-007) e
// arraste numérico em size, offset e no Inspector de animação (INS-008).
//
//   node test/inspector-input-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import {
  documentState,
  launch,
  openFile,
  runCases,
  screen,
  selectControl,
  typeInField,
  uiFile,
} from './unsaved-work-helpers.js';

const scene = (t = {}) => ({
  ...screen,
  main: {
    ...screen.main,
    controls: [{ t: { ...screen.main.controls[0].t, alpha: 0.5, ...t } }, screen.main.controls[1]],
  },
});
const json = async p => JSON.parse((await documentState(p)).text).main.controls[0].t;
const engine = (p, name = 't') =>
  p.evaluate(name => {
    const n = window.studioTest.getScene().items.find(item => item.runtimeName === name);
    return { w: n.w, h: n.h, alpha: n.alpha, x: n.x - n.parent.x, y: n.y - n.parent.y };
  }, name);
const toast = p => p.locator('#toast').innerText();
const field = (p, label) => p.locator('#inspector').getByLabel(label, { exact: true }).first();
async function enter(p, locator, text, key = 'Enter') {
  await typeInField(p, locator, text);
  await p.keyboard.press(key);
  await p.waitForTimeout(300);
}
async function drag(p, locator, dx) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox(),
    x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + dx, y, { steps: 6 });
  await p.mouse.up();
  await p.waitForTimeout(300);
}
async function start(profile, data) {
  const file = await uiFile(profile + '.json', data),
    session = await launch(profile);
  await openFile(session.app, session.p, file);
  await selectControl(session.p, 't');
  return session;
}

await runCases(
  {
    async 'medida inválida é recusada com aviso e não chega ao JSON nem à prévia (INS-006)'() {
      const { p, errors } = await start('entrada', scene());
      for (const [text, message] of [
        ['abc', /Medida inválida/],
        ['-5', /negativo/],
        ['Infinity', /Medida inválida/],
      ]) {
        await enter(p, field(p, 'size X'), text);
        assert.match(await toast(p), message, text);
        assert.deepEqual((await json(p)).size, [80, 40], text);
        assert.equal((await engine(p)).w, 80, text);
      }
      await enter(p, field(p, 'size X'), '12,5');
      assert.deepEqual((await json(p)).size, [12.5, 40]);
      assert.equal((await engine(p)).w, 12.5);
      await enter(p, field(p, 'offset X'), '50%x');
      assert.deepEqual((await json(p)).offset, ['50%x', 20]);
      assert.equal((await engine(p)).x, 6.25, '50%x é metade da largura do próprio controle');
      // Campo numérico com texto que o navegador não lê chega vazio: não pode apagar o alpha.
      await enter(p, field(p, 'Propriedade alpha'), '-');
      assert.equal((await json(p)).alpha, 0.5, 'texto incompleto no campo numérico apagou o alpha');
      assert.match(await toast(p), /Use um número/);
      assert.deepEqual(errors.filter(line => /Unexpected|is not valid JSON/.test(line)), []);
    },
    async 'valor recusado não deixa prévia fantasma no canvas (INS-007)'() {
      const { p } = await start('fantasma', scene());
      const alpha = field(p, 'Propriedade alpha');
      await typeInField(p, alpha, '0.2');
      await p.waitForTimeout(200);
      assert.equal((await engine(p)).alpha, 0.2, 'a prévia acompanha o valor válido');
      await enter(p, alpha, '7', 'Tab');
      assert.match(await toast(p), /fora da faixa/);
      assert.equal((await json(p)).alpha, 0.5);
      assert.equal((await engine(p)).alpha, 0.5, 'o canvas ficou com o valor recusado');
      const sizeX = field(p, 'size X');
      await typeInField(p, sizeX, '30');
      await p.waitForTimeout(200);
      assert.equal((await engine(p)).w, 30, 'a prévia acompanha o valor válido');
      await enter(p, sizeX, 'abc', 'Tab');
      assert.deepEqual((await json(p)).size, [80, 40]);
      assert.equal((await engine(p)).w, 80, 'o canvas ficou com o tamanho recusado');
    },
    async 'roda seguida de troca rápida de seleção grava o valor que a prévia mostrou (INS-007)'() {
      const { p } = await start('roda', scene());
      const alpha = field(p, 'Propriedade alpha');
      await alpha.scrollIntoViewIfNeeded();
      await alpha.click();
      const box = await alpha.boundingBox();
      await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await p.mouse.wheel(0, -100);
      await p.waitForTimeout(30);
      await selectControl(p, 'lab');
      await p.waitForTimeout(500);
      const stored = (await json(p)).alpha;
      assert.notEqual(stored, 0.5, 'o giro da roda se perdeu');
      assert.equal((await engine(p)).alpha, stored, 'o canvas mostra um alpha que não está no JSON');
    },
    async 'arraste horizontal ajusta size, offset com porcentagem e o Inspector de animação (INS-008)'() {
      const { p, errors } = await start('arraste', scene({ offset: ['50%', 20] }));
      await drag(p, field(p, 'size X'), 24);
      const size = (await json(p)).size;
      assert.ok(size[0] > 80 && size[1] === 40, JSON.stringify(size));
      assert.equal((await engine(p)).w, size[0]);
      await p.locator('#undo').click();
      await p.waitForTimeout(300);
      assert.deepEqual((await json(p)).size, [80, 40], 'um Desfazer volta o arraste inteiro');
      await selectControl(p, 't');
      await drag(p, field(p, 'offset X'), 24);
      assert.match(String((await json(p)).offset[0]), /^50% \+ \d+px$/, 'o percentual fica, os pixels somam');
      await selectControl(p, 't');
      const animate = p.getByRole('button', { name: 'Animar alpha', exact: true }).first();
      await animate.scrollIntoViewIfNeeded();
      await animate.click();
      await p.waitForTimeout(600);
      const keyframe = p.locator('#animation-keyframe-inspector').getByLabel('Propriedade alpha', { exact: true }).first();
      const before = await keyframe.inputValue();
      await drag(p, keyframe, 40);
      const after = await p
        .locator('#animation-keyframe-inspector')
        .getByLabel('Propriedade alpha', { exact: true })
        .first()
        .inputValue();
      assert.notEqual(after, before, 'o arraste no Inspector de animação não mudou o valor');
      assert.deepEqual(errors.filter(line => /TypeError|ReferenceError/.test(line)), []);
    },
  },
  'entrada do Inspector',
);
