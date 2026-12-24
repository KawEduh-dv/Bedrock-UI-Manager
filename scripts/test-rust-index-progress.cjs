const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=path.resolve(__dirname,'../rust-app/frontend/assets'),bundle=fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(n=>/^index-.*\.js$/.test(n))),'utf8');
const start=bundle.indexOf('async readTexts(e){'),end=bundle.indexOf('async syncWatches(',start);
assert(start>=0&&end>start,'native resource indexing contract');
function fixture(initial='Indexando recursos: Fixture…',failAt=0){
  const updates=[],batches=[];let status=initial;
  const node={get textContent(){return status;},set textContent(value){status=value;updates.push(value);}};
  const scope={document:{getElementById:()=>node},window:{studio:{index:async paths=>{batches.push(paths);if(batches.length===failAt)throw Error('read failed');return paths.map(path=>({path,text:'{}'}));}}},go:text=>({data:JSON.parse(text)}),_0:()=>true};
  const Class=vm.runInNewContext('(class{'+bundle.slice(start,end)+'})',scope);
  const folder={label:'Fixture',files:Array.from({length:805},(_,i)=>({path:'/file'+i+'.json',relative:'ui/file'+i+'.json'}))};
  return{instance:new Class(),folder,updates,batches,status:()=>status};
}
test('startup indexing reports completed counts while retaining every file',async()=>{
  const f=fixture(),result=await f.instance.readTexts(f.folder);
  assert.equal(result.texts.length,805);
  assert.deepEqual(f.batches.map(b=>b.length),[400,400,5]);
  assert(f.updates.some(s=>s.includes('400 / 805')));
  assert(f.updates.some(s=>s.includes('800 / 805')));
  assert.equal(f.status(),'Indexando recursos: Fixture · 805 / 805 arquivos');
});
test('background reindex does not overwrite another operation status',async()=>{
  const f=fixture('Salvando arquivo…');await f.instance.readTexts(f.folder);
  assert.equal(f.updates.length,0);assert.equal(f.status(),'Salvando arquivo…');
});
test('failed reads remain errors and do not claim all files completed',async()=>{
  const f=fixture(undefined,2);await assert.rejects(()=>f.instance.readTexts(f.folder),/read failed/);
  assert(f.status().includes('400 / 805'));assert(!f.updates.some(s=>s.includes('805 / 805')));
});
