import test from 'node:test';import assert from 'node:assert/strict';import {TemporaryPreviewMode} from '../src/temporary-preview-mode.js';
test('Alt preview restores prior state, ignores repeats, and a deliberate toggle commits',async()=>{let state=false;const writes=[],mode=new TemporaryPreviewMode({read:()=>state,write:async v=>{writes.push(v);state=v;}});mode.press();mode.press();mode.release();mode.release();assert.deepEqual(writes,[true,false]);assert.equal(state,false);state=true;mode.press();mode.release();assert.equal(state,true);state=false;mode.press();mode.commit();mode.release();assert.equal(state,true);});

// D13: Alt só vira prévia depois do prazo; clique ou outra tecla antes disso desarma.
test('Alt agenda a prévia, clique antes do prazo cancela e o prazo confere de novo', async () => {
  let state = false, ready = true;
  const timers = [],
    writes = [],
    mode = new TemporaryPreviewMode({
      read: () => state,
      write: async v => {
        writes.push(v);
        state = v;
      },
      setTimer: (fn, ms) => timers.push({ fn, ms }) && timers.length,
      clearTimer: id => id && (timers[id - 1].fn = null),
    });
  const fire = () => timers.splice(0).forEach(t => t.fn?.());
  mode.schedule(300, () => ready);
  assert.equal(timers[0].ms, 300);
  assert.equal(mode.pending, true);
  assert.deepEqual(writes, [], 'nada muda antes do prazo');
  mode.cancelPending();
  fire();
  assert.deepEqual(writes, [], 'clique antes do prazo mantém o Design');
  mode.schedule(300, () => ready);
  mode.release();
  fire();
  assert.deepEqual(writes, [], 'soltar Alt antes do prazo não faz nada');
  ready = false;
  mode.schedule(300, () => ready);
  fire();
  assert.deepEqual(writes, [], 'gesto começado no meio do prazo impede a prévia');
  ready = true;
  mode.schedule(300, () => ready);
  mode.schedule(300, () => ready);
  assert.equal(timers.length, 1, 'repetição da tecla não reinicia a contagem');
  fire();
  await Promise.resolve();
  assert.deepEqual(writes, [true]);
  mode.release();
  await Promise.resolve();
  assert.deepEqual(writes, [true, false]);
});
