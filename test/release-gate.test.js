import test from 'node:test';import assert from 'node:assert/strict';
import gate from '../scripts/release-gate.cjs';
test('packaging 0.8 requires a fresh successful audit, while earlier internal builds keep working',()=>{
 let calls=0;const run=(...args)=>{calls++;assert.equal(args[1].at(-1),'--release');return{status:0,stdout:'{"approved":true}'};};
 assert.equal(gate.enforceReleaseGate('0.7.14-beta.3',{run}),false);assert.equal(calls,0);
 assert.equal(gate.enforceReleaseGate('0.8.0-beta.0',{run}),true);assert.equal(calls,1);
 for(const result of [{status:1,stdout:'{"approved":false}'},{status:0,stdout:'{"approved":false}'},{status:0,stdout:'unparseable'},{status:null,error:Error('failed')}])assert.throws(()=>gate.enforceReleaseGate('0.8.0-beta.0',{run:()=>result}),/bloqueada/);
});
