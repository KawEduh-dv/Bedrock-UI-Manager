import test from 'node:test';
import assert from 'node:assert/strict';
import {missingTemplateVariables} from '../src/export-validation.js';

test('missing template parameters are found in effective control scope, including nested fields',()=>{
  const vars=Object.assign(Object.create({'$ancestor_param':'ok'}),{'$local_param':'present'});
  const items=[{key:'button',name:'button',runtimeName:'button',vars,raw:{'$button_text':'$local_param'}},{key:'caption',name:'caption',vars,raw:{text:'$missing_caption+$ancestor_param'}}];
  assert.deepEqual(missingTemplateVariables(items).map(issue=>issue.name),['$missing_caption']);
});

test('repeated references in one control produce one actionable issue',()=>{
  const issues=missingTemplateVariables([{key:'toggle',vars:{},raw:{text:'$toggle_name',texture:'$toggle_name'}}]);
  assert.equal(issues.length,1);
  assert.equal(issues[0].name,'$toggle_name');
});
