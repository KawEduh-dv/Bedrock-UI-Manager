// TEX-12: gravação fora do app, seja de imagem, de sidecar ou com outra dimensão, não mexe em quem
// está digitando no Inspector. Sem perder o foco, sem confirmar texto pela metade.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BLUE,
  GREEN,
  RED,
  clickControl,
  createPack,
  image,
  launch,
  openFromExplorer,
  openPack,
  png,
  showsColor,
  sleep,
  tempDir,
  until,
  write,
  writeAtomic,
} from './resource-watch-fixture.js';

const root = await tempDir('foco');
await createPack(
  root,
  'foco',
  {
    'main.json': {
      namespace: 'foco',
      main: { type: 'panel', size: [320, 200], controls: [image('alvo', 'textures/ui/alvo', 10, 10)] },
    },
  },
  { 'textures/ui/alvo.png': png(RED), 'textures/ui/alvo_abcXYZ.png': png(BLUE) },
);
const alvo = path.join(root, 'textures', 'ui', 'alvo.png');
const session = await launch('foco'),
  { p } = session;
const field = p.getByRole('textbox', { name: 'Caminho da textura', exact: true });
const situation = () =>
  p.evaluate(() => {
    const active = document.activeElement,
      t = window.studioTest,
      document_ = t.getDocument();
    return {
      focus: active?.getAttribute('aria-label') ?? active?.tagName,
      value: active?.value,
      sameField: active === window.typingField,
      reference: document_.data.main.controls[0].alvo.texture,
      dirty: document_.dirty,
    };
  });
const untouched = async (label, value) => {
  const now = await situation();
  assert.equal(now.focus, 'Caminho da textura', label + ': o campo perdeu o foco: ' + JSON.stringify(now));
  assert.equal(now.sameField, true, label + ': o campo foi recriado: ' + JSON.stringify(now));
  assert.equal(now.value, value, label + ': o texto digitado mudou: ' + JSON.stringify(now));
  assert.equal(now.reference, 'textures/ui/alvo', label + ': texto pela metade foi gravado no documento');
  assert.equal(now.dirty, false, label + ': o documento ficou sujo sem ninguém confirmar');
};
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', RED, 8000), 'textura inicial não apareceu');
  await clickControl(p, 'alvo');
  await field.click();
  await field.press('End');
  await p.keyboard.type('_abc');
  await p.evaluate(() => (window.typingField = document.activeElement));

  // Só a imagem mudou.
  await writeAtomic(alvo, png(GREEN));
  assert.ok(await showsColor(p, 'alvo', GREEN, 4000), 'canvas não acompanhou o arquivo');
  await untouched('imagem', 'textures/ui/alvo_abc');

  // A imagem mudou de tamanho.
  await writeAtomic(alvo, png(BLUE, 32, 32));
  assert.ok(await showsColor(p, 'alvo', BLUE, 4000), 'canvas não acompanhou o arquivo');
  await untouched('dimensão', 'textures/ui/alvo_abc');

  // Sidecar novo: é texto, e texto novo refaz o documento na tela.
  await write(root, 'textures/ui/alvo.json', JSON.stringify({ nineslice_size: 4, base_size: [32, 32] }));
  assert.ok(
    await until(
      () =>
        p.evaluate(() => window.studioTest.assets.textureMetadata('textures/ui/alvo').nineslice_size === 4),
      4000,
    ),
    'o sidecar novo não chegou aos recursos',
  );
  await sleep(250);
  await untouched('sidecar', 'textures/ui/alvo_abc');

  // A digitação segue de onde parou, e Enter confirma o texto inteiro.
  await p.keyboard.type('XYZ');
  await untouched('digitação', 'textures/ui/alvo_abcXYZ');
  await p.keyboard.press('Enter');
  await field.blur();
  assert.ok(
    await until(async () => (await situation()).reference === 'textures/ui/alvo_abcXYZ', 3000),
    'o texto completo não foi confirmado: ' + JSON.stringify(await situation()),
  );

  // O que ficou esperando chega quando o campo é solto, sem precisar de nova edição.
  await clickControl(p, 'alvo');
  await field.click();
  await p.evaluate(() => (window.typingField = document.activeElement));
  await write(root, 'textures/ui/alvo_abcXYZ.json', JSON.stringify({ nineslice_size: 2 }));
  assert.ok(
    await until(
      () =>
        p.evaluate(
          () => window.studioTest.assets.textureMetadata('textures/ui/alvo_abcXYZ').nineslice_size === 2,
        ),
      4000,
    ),
    'o segundo sidecar não chegou aos recursos',
  );
  await sleep(250);
  assert.equal(
    await p.evaluate(() => document.activeElement === window.typingField),
    true,
    'o campo em foco foi recriado',
  );
  await p.evaluate(() => document.activeElement?.blur());
  assert.ok(
    await until(
      () =>
        p.evaluate(
          () =>
            document.querySelector('[aria-label="Caminho da textura"]') !== window.typingField &&
            !!document.querySelector('[aria-label="Caminho da textura"]'),
        ),
      3000,
    ),
    'o Inspector não se atualizou depois que o campo foi solto',
  );

  assert.deepEqual(session.errors, []);
  console.log('PASS imagem, dimensão e sidecar alterados fora não tiram o foco nem gravam texto pela metade');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
