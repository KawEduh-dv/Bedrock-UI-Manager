import test from 'node:test';import assert from 'node:assert/strict';
import {documentationURL,documentationBase} from '../documentation.mjs';
import {propertyMetadata,propertyEnums} from '../src/ui-schema.js';
import {supported} from '../src/validation.js';
test('documentation links use the actual Wiki section names and disallow arbitrary destinations',()=>{
 for(const [property,section]of Object.entries({texture:'sprite',text:'text',anchor_from:'layout',binding_type:'data-binding',duration:'animations',orientation:'stack-panel',hover_control:'button',button_mappings:'input'}))assert.equal(documentationURL(property),documentationBase+'#'+section);
 assert.equal(documentationURL(''),documentationBase);
 for(const bad of ['https://other.invalid','texture#other','../path','Texture','text?query'])assert.throws(()=>documentationURL(bad));
});
test('documented defaults, authoring suggestions and preview coverage have independent meanings',()=>{
 assert.equal(propertyMetadata('alpha').documentedDefault,1);assert.deepEqual(propertyMetadata('size').documentedDefault,['default','default']);
 assert.equal(propertyMetadata('duration').kind,'number');assert.equal(propertyMetadata('radio_toggle_group').kind,'boolean');
 assert(propertyEnums.type.includes('collection_panel'));assert(!supported.has('collection_panel'));
 assert(supported.has('text_edit'));assert(!propertyEnums.type.includes('text_edit'));
 assert.equal(propertyMetadata('alpha','unverified').compatibility.status,'unknown');
});
