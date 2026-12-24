import test from 'node:test';import assert from 'node:assert/strict';
import {previewLayoutTarget} from '../src/flow-edit.js';
test('preview owner follows only actual ancestry and preserves the nearest nested layout',()=>{
 const root={key:'root',value:{type:'panel'}},stack={key:'stack',value:{type:'stack_panel'},parent:root},grid={key:'grid',value:{type:'grid'},parent:stack},slot={key:'slot',value:{type:'panel'},parent:grid},image={key:'image',value:{type:'image'},parent:slot},independent={key:'other',value:{type:'image'},parent:root};
 for(const n of [root,stack,grid,slot,image,independent])n.path=[n.key];
 assert.equal(previewLayoutTarget(image),image);assert.equal(previewLayoutTarget(slot),grid);assert.equal(previewLayoutTarget(grid),grid);assert.equal(previewLayoutTarget(stack),stack);assert.equal(previewLayoutTarget(independent),independent);assert.equal(previewLayoutTarget(image),image);assert.equal(previewLayoutTarget(independent),independent);
});
