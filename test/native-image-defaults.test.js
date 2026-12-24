import test from 'node:test';import assert from 'node:assert/strict';import {effectiveImageMode,imageRegion,imageTiles,nativeImageMode,imageFit} from '../src/image-fit.js';
test('native sprite preserves default ratio, centering square inside a wide control',()=>{assert.deepEqual(imageFit(160,40,32,32,nativeImageMode({})),{x:60,y:0,w:40,h:40});assert.equal(nativeImageMode({keep_ratio:true,fill:false}),'contain');});
test('native explicit fill or keep_ratio=false preserves stretching; editor sizing remains independent',()=>{for(const properties of [{fill:true},{keep_ratio:false},{keep_ratio:true,fill:true}])assert.deepEqual(imageFit(160,40,32,32,nativeImageMode(properties)),{x:0,y:0,w:160,h:40});});
// FID-01: desenho, clique e derivação perguntam a mesma coisa, então não têm como divergir.
test('sem escolha no editor vale a regra nativa; auto e vazio são a mesma coisa',()=>{
  for(const value of [{},{_editorSizing:'auto'},{_editorSizing:''},{_editorSizing:undefined}])assert.equal(effectiveImageMode(value),'contain');
  assert.equal(effectiveImageMode({fill:true}),'auto');
  assert.equal(effectiveImageMode({keep_ratio:false,_editorSizing:'auto'}),'auto');
  assert.deepEqual(imageFit(160,40,32,32,effectiveImageMode({})),{x:60,y:0,w:40,h:40});
  assert.deepEqual(imageFit(160,40,32,32,effectiveImageMode({fill:true})),{x:0,y:0,w:160,h:40});
});
test('a escolha do painel vence a regra nativa nos dois sentidos',()=>{
  assert.equal(effectiveImageMode({fill:true,_editorSizing:'contain'}),'contain');
  assert.equal(effectiveImageMode({_editorSizing:'stretch'}),'stretch');
  assert.equal(effectiveImageMode({_editorSizing:'cover'}),'cover');
  assert.deepEqual(imageFit(160,40,32,32,effectiveImageMode({_editorSizing:'stretch'})),{x:0,y:0,w:160,h:40});
  assert.deepEqual(imageFit(160,40,32,32,effectiveImageMode({_editorSizing:'cover'})),{x:0,y:-60,w:160,h:160});
});
test('uv e uv_size vazios valem a imagem inteira, como nos modelos nativos',()=>{
  for(const value of [{},{uv:[],uv_size:[]},{uv:'#x',uv_size:'#y'}])assert.deepEqual(imageRegion(value,32,16),{x:0,y:0,w:32,h:16});
  assert.deepEqual(imageRegion({uv:[4,2],uv_size:[8,6]},32,16),{x:4,y:2,w:8,h:6});
});
test('tiled liga o ladrilho com ou sem uv; o uv só escolhe o recorte que se repete (FID-09)',()=>{
  assert.equal(imageTiles({tiled:true}),true);
  assert.equal(imageTiles({tiled:'x',uv:[]}),true);
  assert.equal(imageTiles({tiled:true,uv:[0,0]}),true);
  assert.equal(imageTiles({}),false);
});
