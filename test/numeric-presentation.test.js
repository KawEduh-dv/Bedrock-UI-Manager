import test from 'node:test';import assert from 'node:assert/strict';
import {compactNumber} from '../src/numeric-presentation.js';
test('compact presentation retains meaningful tiny values and never changes source number',()=>{
 const exact=-70.66666666666669;
 assert.equal(compactNumber(exact),'-70.666667');assert.equal(exact,-70.66666666666669);
 assert.equal(compactNumber(.00000000001),'1e-11');assert.equal(compactNumber(12),'12');assert.equal(compactNumber(-0),'0');
});
