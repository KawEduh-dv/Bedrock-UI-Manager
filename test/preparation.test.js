import test from 'node:test';import assert from 'node:assert/strict';
import {DependencyIndex,SceneCache,preparationStates} from '../src/preparation.js';
import {Document,parseUI,Registry,attachNamespace,inferredNamespace} from '../src/model.js';import {parseTree} from 'jsonc-parser';import {Resources,resourceParseStats} from '../src/resources.js';import {transformScene} from '../src/drag.js';
test('dependency preparation follows an inherited root absent from a namespace-less override',async()=>{
 const base={namespace:'renamed',template:{type:'screen'},'entry@renamed.template':{controls:[{picture:{type:'image',texture:'textures/observed'}}]}},overlay={'entry/picture':{alpha:.5}},before=JSON.stringify(overlay);attachNamespace(overlay,'renamed');const registry=new Registry();registry.set([overlay,base]);
 const graph=await new DependencyIndex().prepare(overlay,'entry@renamed.template',registry);assert(graph.definitions.some(d=>d.value===base['entry@renamed.template']));assert(graph.textures.has('textures/observed'));assert.equal(graph.status,'ready');assert.equal(inferredNamespace(overlay),'renamed');assert.equal(inferredNamespace(base),undefined);assert.equal(JSON.stringify(overlay),before);
});
const setup=()=>{const c={namespace:'c',leaf:{type:'image',texture:'textures/ui/test',anims:['@c.fade'],bindings:[{binding_name:'#custom'}]},fade:{anim_type:'alpha',from:0,to:1}},b={namespace:'b','base@c.leaf':{}},a={namespace:'a','root@b.base':{controls:[{'second@c.leaf':{}}]}};const registry=new Registry();registry.set([a,b,c]);return {a,b,c,registry};};
test('transitive definitions, bindings, animations and textures keep source identities',async()=>{const {a,c,registry}=setup(),index=new DependencyIndex(),graph=await index.prepare(a,'root@b.base',registry,{source:data=>({path:data.namespace+'.json'})});assert.equal(graph.files.size,3);assert(graph.symbols.has('#custom'));assert(graph.textures.has('textures/ui/test'));assert(graph.references.some(r=>r.kind==='animation'));assert(graph.definitions.some(d=>d.value===c.leaf));assert.equal(graph.status,'ready');assert.equal(await index.prepare(a,'root@b.base',registry),graph);});
test('shared references are indexed once, cycles terminate and missing references diagnose',async()=>{const a={namespace:'a','root@a.loop':{},'loop@a.root':{},'missing@unknown.none':{}};const registry=new Registry();registry.set([a]);const index=new DependencyIndex(),graph=await index.prepare(a,'root@a.loop',registry);assert(graph.cycles.length);assert(graph.definitions.length<5);const missing=await index.prepare(a,'missing@unknown.none',registry);assert.equal(missing.status,'partial');assert.equal(missing.references.find(r=>!r.target).reference,'unknown.none');});
test('unchanged dependency versions reuse graph, changed shared definitions invalidate',async()=>{const {a,b,c,registry}=setup(),index=new DependencyIndex();const first=await index.prepare(a,'root@b.base',registry);assert.equal(await index.prepare(a,'root@b.base',registry),first);const replacement={...c,leaf:{...c.leaf,texture:'textures/new'}};registry.set([a,b,replacement]);const next=await index.prepare(a,'root@b.base',registry);assert.notEqual(next,first);assert(next.textures.has('textures/new'));assert.equal(index.hits,1);});
test('duplicate candidates expose registry priority instead of fuzzy guessing',async()=>{const {a,b,c,registry}=setup(),other={...c,leaf:{type:'label',text:'overlay'}};registry.set([a,b,c,other]);const graph=await new DependencyIndex().prepare(a,'root@b.base',registry);const ref=graph.references.find(r=>r.reference==='c.leaf');assert.equal(ref.target.value,c.leaf);assert.equal(ref.candidates.length,2);assert(graph.definitions.some(d=>d.value===other.leaf));});
test('preparation aborts cooperatively and never caches partial cancelled results',async()=>{const {a,registry}=setup(),controller=new AbortController();controller.abort();await assert.rejects(new DependencyIndex().prepare(a,'root@b.base',registry,{signal:controller.signal}),{name:'AbortError'});});
test('known states bounded without Cartesian combinations, cache respects entry/node budget',()=>{const rows=preparationStates(Array.from({length:200},(_,i)=>({label:String(i),values:{['#x'+i]:true}})));assert.equal(rows.length,24);const cache=new SceneCache({entries:3,nodes:5});for(let i=0;i<5;i++)cache.set(i,{scene:{items:[1,2]}});assert.equal(cache.size,2);assert(cache.evictions>=3);});
test('temporary translation remaps subtree/parent links and recomputes clips without source mutation',()=>{const parent={key:'p',value:{type:'panel',clips_children:true},x:10,y:10,w:20,h:20,depth:0,kids:[],parent:null},child={key:'c',value:{type:'image'},x:12,y:12,w:5,h:5,depth:1,parent,kids:[],clip:{x:10,y:10,w:20,h:20}};parent.kids=[child];const next=transformScene({items:[child,parent]},parent,{x:30,y:40,w:20,h:20}),c=next.items[0],p=next.items[1];assert.equal(c.parent,p);assert.equal(p.kids[0],c);assert.deepEqual(c.clip,{x:30,y:40,w:20,h:20});assert.equal(child.x,12);assert.equal(c.x,32);});
test('prepared data and AST are reused without mutation; undo restores source identity',()=>{const text='{"namespace":"prepared","root":{"type":"panel","alpha":1}}',prepared={text,...parseUI(text),tree:parseTree(text)},doc=new Document({text,prepared});assert.equal(doc.data,prepared.data);assert.equal(doc.tree,prepared.tree);doc.edit(['root','alpha'],.5);assert.equal(prepared.data.root.alpha,1);doc.undo();assert.equal(doc.data,prepared.data);const registry=new Registry();registry.set([doc.data,doc.data]);assert.equal(registry.documents.length,1);assert.equal(registry.layers.get('prepared.root').length,1);});
test('resource versions parse once across rebuilds and only the changed file parses again',()=>{const resources=new Resources(),file={path:'/preparation-test/ui/file.json',relative:'ui/file.json',role:'project'},text='{"namespace":"file","root":{"type":"panel"}}';resources.sources.set('fixture',{files:[file],texts:[{path:file.path,text}],role:'project'});const before=resourceParseStats.misses;resources.rebuild();const data=resources.documents[0];resources.rebuild();assert.equal(resources.documents[0],data);assert.equal(resourceParseStats.misses,before+1);resources.applyFileChanges([{type:'changed',path:file.path,source:'fixture'}],[{path:file.path,text:text.replace('panel','image')}]);assert.equal(resourceParseStats.misses,before+2);assert.equal(resources.documents[0].root.type,'image');});

test('evento e chave de idioma em variável não viram referência de definição', async () => {
  const data = {
    namespace: 'forma',
    main: {
      type: 'button',
      $pressed_button_name: 'button.menu_exit',
      $toggle_name: 'toggle.toggle_on',
      $slider_name: 'slider.small_decrease',
      $button_text: 'gui.ok',
      $outro_texto: 'forma.chave_de_idioma',
    },
  };
  const registry = new Registry();
  registry.set([data]);
  const graph = await new DependencyIndex().prepare(data, 'main', registry);
  assert.deepEqual(
    graph.references.filter(row => !row.target).map(row => row.reference),
    [],
  );
  assert.equal(graph.status, 'ready');
});

test('variável com definição que existe leva a dependência, e a que falta aparece onde é usada', async () => {
  const data = {
    namespace: 'tela',
    main: {
      type: 'panel',
      $conteudo: 'outra.painel',
      $errado: 'outra.nao_existe',
      controls: [{ 'miolo@tela.base': {} }, { 'quebrado@$errado': {} }],
    },
    base: { type: 'panel', controls: [{ 'filho@$conteudo': {} }] },
  };
  const other = { namespace: 'outra', painel: { type: 'panel' } };
  const registry = new Registry();
  registry.set([data, other]);
  const graph = await new DependencyIndex().prepare(data, 'main', registry);
  assert(graph.definitions.some(row => row.value === other.painel));
  assert.deepEqual(
    [...new Set(graph.references.filter(row => !row.target).map(row => row.reference))],
    ['outra.nao_existe'],
  );
  assert.equal(graph.status, 'partial');
});
