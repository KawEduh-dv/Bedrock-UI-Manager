import test from 'node:test';import assert from 'node:assert/strict';import {AutoSave} from '../src/autosave.js';import {normalizeSettings} from '../src/settings.js';
const target=extra=>({path:'owned.json',text:'new',saved:'old',dirty:true,valid:true,...extra});
test('autosave is configurable, skips unsaved/invalid/protected/training documents and retains newer edits',async()=>{const a=target(),documents=[a,target({path:null}),target({readOnly:true}),target({training:true}),target({valid:false})],writes=[],c=new AutoSave({documents:()=>documents,write:async(d,text,expected)=>{writes.push({text,expected});d.text='newer';return{path:d.path};}});try{assert.deepEqual(await c.flush(),[]);c.configure({autoSave:true,autoSaveFiles:true,autoSaveInterval:30});assert.equal((await c.flush()).length,1);assert.deepEqual(writes,[{text:'new',expected:'old'}]);assert.equal(a.text,'newer');assert.equal(a.saved,'new');c.configure({autoSave:false,autoSaveFiles:true});assert.deepEqual(await c.flush(),[]);assert.equal(c.timer,null);}finally{c.dispose();}});
test('failed snapshots are reported once, concurrent flushes cannot duplicate writes, manual resolution permits retry',async()=>{const d=target();let calls=0,errors=0;const c=new AutoSave({documents:()=>[d],write:async()=>{calls++;await Promise.resolve();throw Error('external edit');},error:()=>errors++});try{c.configure({autoSave:true,autoSaveFiles:true});await Promise.all([c.flush(),c.flush()]);await c.flush();assert.equal(calls,1);assert.equal(errors,1);assert.equal(d.saved,'old');d.saved='external';await c.flush();assert.equal(calls,2);assert.equal(errors,2);}finally{c.dispose();}});
test('rascunho restaurado espera a pessoa salvar; depois disso o autosave volta a valer',async()=>{const d=target({recovered:true}),writes=[],c=new AutoSave({documents:()=>[d],write:async(document,text)=>{writes.push(text);return{path:document.path};}});try{c.configure({autoSave:true,autoSaveFiles:true,autoSaveInterval:30});assert.deepEqual(await c.flush(),[]);assert.deepEqual(writes,[]);d.recovered=false;assert.equal((await c.flush()).length,1);assert.deepEqual(writes,['new']);}finally{c.dispose();}});
test('autosave preferences retain existing defaults and bound the interval',()=>{assert.equal(normalizeSettings().autoSave,true);assert.equal(normalizeSettings().autoSaveFiles,false);assert.equal(normalizeSettings({autoSave:false}).autoSave,false);assert.equal(normalizeSettings({autoSaveInterval:1}).autoSaveInterval,5);assert.equal(normalizeSettings({autoSaveInterval:1000}).autoSaveInterval,300);});
test('autosave pula documento em conflito com o disco e volta quando a pessoa resolve', async () => {
  const d = target({ externalConflict: true }),
    writes = [],
    auto = new AutoSave({
      documents: () => [d],
      write: async (document, text) => {
        writes.push(text);
        return { path: document.path };
      },
    });
  auto.configure({ autoSave: true, autoSaveFiles: true, autoSaveInterval: 9999 });
  assert.deepEqual(await auto.flush(), []);
  assert.deepEqual(writes, []);
  d.externalConflict = false;
  assert.equal((await auto.flush()).length, 1);
  assert.deepEqual(writes, ['new']);
  auto.dispose();
});
