import test from 'node:test';import assert from 'node:assert/strict';import {scriptTextProducers} from '../src/protocol-discovery.js';
test('static producers preserve proven literals, template formats, lexical scope and never execute scripts',()=>{
 const code="throw Error('MUST NOT EXECUTE');const msg='boss:'+'Dragon:75';p.onScreenDisplay.setTitle(msg);{const msg='other';p.onScreenDisplay.setActionBar(msg);}function f(msg){p.onScreenDisplay.setTitle(msg)}p.onScreenDisplay.updateSubtitle(`level:${score}`);";
 const rows=scriptTextProducers(code);assert.equal(rows[0].message,'boss:Dragon:75');assert.equal(rows[1].message,'other');assert.equal(rows[2].exact,false);assert.equal(rows[3].channel,'subtitle');assert.equal(rows[3].parts[0].text,'level:');assert(!Object.hasOwn(rows[3],'message'));
});
test('command messages need actual literal delivery, comments and arbitrary strings are not producers',()=>{
 const rows=scriptTextProducers("// p.onScreenDisplay.setTitle('fake')\nconst unused='boss:100';p.runCommand('title @s actionbar value:75');p.runCommand('titleraw @s subtitle {\"rawtext\":[{\"text\":\"Known\"}]}');p.runCommand(cmd);");
 assert.equal(rows.length,3);assert.equal(rows[0].message,'value:75');assert.equal(rows[1].message,'Known');assert.equal(rows[2].channel,'command-unknown');
});
test('renamed variables, receiver, identifiers and protocol prefix remain discoverable without pack-specific rules',()=>{
 const a=scriptTextProducers("const one='prefix:'+count;player.onScreenDisplay.setActionBar(one);"),b=scriptTextProducers("const renamed='different:'+amount;subject.onScreenDisplay.setActionBar(renamed);");
 assert.equal(a[0].channel,b[0].channel);assert.equal(a[0].parts[0].text,'prefix:');assert.equal(b[0].parts[0].text,'different:');assert(!a[0].exact&&!b[0].exact);
});

test('object prototype methods and dynamic computed properties are not text APIs',()=>{
 assert.deepEqual(scriptTextProducers("value.toString();value.constructor();view[setTitle]('unknown');"),[]);
 assert.equal(scriptTextProducers("view['setTitle']('known');")[0].message,'known');
});

test('wrapper argument forwarding reveals real payload formats without evaluating callback or function code',()=>{
 const rows=scriptTextProducers("function deliver(p, msg){throw Error('NO');system.run(()=>p.onScreenDisplay.setTitle(msg));}deliver(player,`armor_hud:${amount}`);deliver(other,'armor_hud:75');");
 const forwarded=rows.filter(row=>row.via?.length);assert.equal(forwarded.length,2);assert.equal(forwarded[0].parts[0].text,'armor_hud:');assert.equal(forwarded[0].exact,false);assert.equal(forwarded[1].message,'armor_hud:75');
 const shadows=scriptTextProducers("const msg='OUTER';function f({msg}){p.onScreenDisplay.setTitle(msg);}f({msg:'INNER'});");assert(shadows.every(row=>!row.exact));
});

test('bundled var literal assignments are evidence-bearing candidates, never proved runtime constants',()=>{
 const rows=scriptTextProducers("var prefix;function initialize(){prefix='encoded:';}function deliver(p,msg){p.onScreenDisplay.setTitle(msg);}deliver(player,prefix+amount);");
 const row=rows.find(row=>row.via?.length);assert.equal(row.exact,false);assert.equal(row.parts[0].text,'encoded:');assert.equal(row.parts[0].assignedLiteral.symbol,'prefix');assert(!Object.hasOwn(row,'message'));
 const shadow=scriptTextProducers("var prefix;prefix='OUTER';function send(prefix){p.onScreenDisplay.setTitle(prefix);}send('INNER');");assert(!shadow[0].parts.some(part=>part.text==='OUTER'));
 const changing=scriptTextProducers("var prefix;prefix='FIRST';prefix=dynamic;p.onScreenDisplay.setTitle(prefix);");assert(!changing[0].parts.some(part=>part.text==='FIRST'));
});
