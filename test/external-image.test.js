import test from 'node:test';
import assert from 'node:assert/strict';
import { canOpenExternally, openExternalImage } from '../src/external-image.js';

const assets = (paths = {}) => ({ project: 'C:/pack', texturePath: name => paths[name] });
const studio = result => ({
  requests: [],
  async externalTexture(request) {
    this.requests.push(request);
    return result;
  },
});

test('pede o arquivo da referência e o pack aberto, e devolve a mensagem da tela', async () => {
  const host = studio({ label: 'Paint.exe', relative: 'textures/ui/a.png', size: 10 }),
    opened = await openExternalImage(
      assets({ 'textures/ui/a': 'C:/pack/textures/ui/a.png' }),
      'textures/ui/a',
      host,
    );
  assert.deepEqual(host.requests, [
    { action: 'edit', file: 'C:/pack/textures/ui/a.png', project: 'C:/pack' },
  ]);
  assert.equal(
    opened.message,
    'Imagem aberta no editor externo. Ao salvar lá, a prévia atualiza sozinha · Paint.exe · textures/ui/a.png',
  );
});

test('explica a cópia criada e a cópia reaproveitada', async () => {
  const paths = { a: 'C:/vanilla/a.png' };
  assert.match(
    (await openExternalImage(assets(paths), 'a', studio({ label: 'P', copied: true }))).message,
    /protegida.*criou uma cópia/,
  );
  assert.match(
    (await openExternalImage(assets(paths), 'a', studio({ label: 'P', reused: true }))).message,
    /protegida.*já está no pack/,
  );
});

test('avisa quando o arquivo passa do que a prévia lê', async () => {
  const opened = await openExternalImage(
    assets({ a: 'C:/pack/a.png' }),
    'a',
    studio({ label: 'P', size: 33 * 1024 * 1024 }),
  );
  assert.match(opened.message, /acima de 32 MB não aparecem na prévia/);
});

test('cancelar a escolha do programa não é erro', async () => {
  assert.equal(await openExternalImage(assets({ a: 'C:/a.png' }), 'a', studio(null)), null);
});

test('textura sem arquivo diz o motivo sem chamar o programa', async () => {
  const host = studio({});
  await assert.rejects(() => openExternalImage(assets(), 'textures/ui/nada', host), /não está nas fontes/);
  await assert.rejects(() => openExternalImage(assets(), '#binding', host), /durante o jogo/);
  await assert.rejects(() => openExternalImage(assets(), '$variavel', host), /durante o jogo/);
  await assert.rejects(() => openExternalImage(assets(), '', host), /durante o jogo/);
  assert.deepEqual(host.requests, []);
});

test('sem o aplicativo de computador a ação não existe', async () => {
  assert.equal(canOpenExternally({}), false);
  assert.equal(canOpenExternally(studio({})), true);
  await assert.rejects(
    () => openExternalImage(assets({ a: 'C:/a.png' }), 'a', {}),
    /aplicativo de computador/,
  );
});
