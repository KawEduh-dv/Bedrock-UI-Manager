// Actual TCP/native executable tests with synthetic peers. No real UI capture is claimed.
const assert=require('node:assert/strict'),net=require('node:net'),cp=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),scratch=fs.mkdtempSync(path.join(os.tmpdir(),'bui-debug-wire-'));
const exe=path.join(require('./rust-environment.cjs').rustEnvironment(root).env.CARGO_TARGET_DIR,'debug/examples/game_debug_probe'+(process.platform==='win32'?'.exe':''));
const frame=value=>{const bytes=Buffer.from(JSON.stringify(value)+'\n');return Buffer.concat([Buffer.from(bytes.length.toString(16).padStart(8,'0')+'\n'),bytes]);};
const moduleInfo={name:'Fixture module',module_uuid:'11111111-1111-4111-8111-111111111111'};
const protocol=(version=11,plugins=[moduleInfo],auth=false)=>({type:'event',event:{type:'ProtocolEvent',version,...(plugins===null?{}:{plugins}),require_passcode:auth}});
const raw='  §r§fhidden_protocol\u200b\nBotão: Madeira / 金  ';
const print=text=>({type:'event',event:{type:'PrintEvent',message:text,logLevel:2}});
const syntheticSecret='TEST-ONLY-NEVER-AN-ACTUAL-CREDENTIAL';
const results=[];
const firstFrame=socket=>new Promise((resolve,reject)=>{let buffer=Buffer.alloc(0);const receive=bytes=>{buffer=Buffer.concat([buffer,bytes]);if(buffer.length<9)return;const size=parseInt(buffer.subarray(0,8).toString(),16);if(buffer.length>=size+9){socket.off('data',receive);resolve(JSON.parse(buffer.subarray(9,size+9)));}};socket.on('data',receive);socket.once('error',reject);});
async function run(name,mode,exchange,{exit=0,env={},timeout=1500,extraArgs=[]}={}){
 const output=path.join(scratch,name+'.json');let socket,server,child,exchangeError;
 const connected=peer=>{socket=peer;socket.on('error',()=>{});Promise.resolve(exchange(peer)).catch(error=>{exchangeError=error;socket.destroy();});};
 const reservation=net.createServer();await new Promise((resolve,reject)=>{reservation.once('error',reject);reservation.listen(0,'127.0.0.1',resolve);});
 const port=reservation.address().port;
 if(mode==='connect'){server=reservation;server.on('connection',connected);}else await new Promise(resolve=>reservation.close(resolve));
 child=cp.spawn(exe,[mode,String(port),output,...extraArgs],{windowsHide:true,stdio:'ignore',env:{...process.env,BUI_DEBUG_PASSCODE:syntheticSecret,BUI_DEBUG_PROBE_TIMEOUT_MS:String(timeout),...env}});
 const hardTimeout=setTimeout(()=>child.kill(),6000);
 const exited=new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',resolve);});
 try{
  if(mode==='listen'){
   for(let attempt=0;attempt<60&&!socket;attempt++){
    if(child.exitCode!==null)break;
    await new Promise(resolve=>{const candidate=net.connect({host:'127.0.0.1',port});candidate.once('connect',()=>{connected(candidate);resolve();});candidate.once('error',()=>{candidate.destroy();setTimeout(resolve,20);});});
   }
   assert(socket,'Native loopback listener did not become available');
  }
  const code=await exited;if(exchangeError)throw exchangeError;assert.equal(code,exit,name);
  const evidence=JSON.parse(fs.readFileSync(output,'utf8'));
  assert.equal(evidence.status,exit===0?'completed':'failed',name);
  assert.equal(evidence.ocrUsed,false);assert.equal(evidence.runtimeUiCaptured,false);assert.equal(evidence.peerIdentityVerified,false);
  assert(evidence.messages.length<=128);assert(evidence.retainedBytes<=8*1024*1024);
  assert(!JSON.stringify(evidence).includes(syntheticSecret),'Credentials must not be written into evidence');
  results.push({name,exit:code,status:evidence.status,termination:evidence.termination,messages:evidence.messages.length,retainedBytes:evidence.retainedBytes});
  return evidence;
 }finally{clearTimeout(hardTimeout);socket?.destroy();server?.close();if(child.exitCode===null)child.kill();}
}
(async()=>{
 for(const mode of ['connect','listen']){
  const hello=protocol();const message=print(raw);
  const result=await run('unicode-no-secret-'+mode,mode,async socket=>{const bytes=frame(hello);socket.write(bytes.subarray(0,4));setTimeout(()=>socket.write(bytes.subarray(4)),10);const ack=await firstFrame(socket);assert.equal(ack.version,11);assert.equal(ack.target_module_uuid,moduleInfo.module_uuid);assert(!Object.hasOwn(ack,'passcode'));socket.end(frame(message));});
  assert.equal(result.handshakeResponseSent,true);assert.deepEqual(result.messages,[hello,message]);assert.equal(result.messages[1].event.message,raw);
 }
 const legacy=protocol(2,null);
 await run('legacy-diagnostics','connect',async socket=>{socket.write(frame(legacy));const ack=await firstFrame(socket);assert.equal(ack.version,2);assert(!Object.hasOwn(ack,'target_module_uuid'));assert(!Object.hasOwn(ack,'passcode'));socket.end();});
 const modules=[moduleInfo,{name:'Second',module_uuid:'22222222-2222-4222-8222-222222222222'}];
 const ambiguous=await run('module-choice-retained','connect',socket=>socket.end(frame(protocol(11,modules))),{exit:1});
 assert(ambiguous.error.includes('Escolha'));assert.deepEqual(ambiguous.messages[0].event.plugins,modules);
 const noAuthorization=await run('required-secret-not-authorized','connect',socket=>socket.end(frame(protocol(11,[moduleInfo],true))),{exit:1,env:{BUI_DEBUG_AUTHORIZE_PASSCODE:'0'}});
 assert.equal(noAuthorization.handshakeResponseSent,false);assert(noAuthorization.error.includes('código de acesso'));
 await run('authorized-secret-ephemeral','connect',async socket=>{socket.write(frame(protocol(11,[moduleInfo],true)));const ack=await firstFrame(socket);assert.equal(ack.passcode,syntheticSecret);socket.end();},{extraArgs:['--authorize-local-peer-passcode']});
 const empty=await run('no-handshake','connect',socket=>socket.end(),{exit:1});assert.equal(empty.handshakeResponseSent,false);
 const partial=await run('partial-deadline-retains-context','connect',async socket=>{socket.write(frame(protocol()));await firstFrame(socket);socket.write('00000100\n{');},{exit:1,timeout:300});
 assert.equal(partial.termination,'deadline');assert.equal(partial.messages.length,1);assert(partial.error.includes('completar'));
 const malformed=await run('malformed-late-retains-context','connect',async socket=>{socket.write(frame(protocol()));await firstFrame(socket);socket.end('invalid!\n');},{exit:1});assert.equal(malformed.messages.length,1);
 const limited=await run('event-limit','connect',async socket=>{socket.write(frame(protocol()));await firstFrame(socket);socket.end(Buffer.concat(Array.from({length:140},()=>frame(print('fixture')))));},{exit:1});
 assert.equal(limited.termination,'evidence_limit');assert.equal(limited.messages.length,128);
 const byteLimited=await run('byte-limit','connect',async socket=>{socket.write(frame(protocol()));await firstFrame(socket);const large=frame(print('x'.repeat(3*1024*1024)));socket.end(Buffer.concat([large,large,large]));},{exit:1,timeout:5000});assert.equal(byteLimited.termination,'evidence_limit');
 const summary={passed:true,fixtureOnly:true,exeSha256:crypto.createHash('sha256').update(fs.readFileSync(exe)).digest('hex'),results};
 fs.mkdirSync(path.join(root,'artifacts/runtime-import'),{recursive:true});fs.writeFileSync(path.join(root,'artifacts/runtime-import/debugger-tcp-fixtures.json'),JSON.stringify(summary,null,2));
 console.log(`PASS ${results.length} native TCP fixtures: exact text, legacy protocol, connect/listen, credentials, failure context and resource limits. No live game capture claimed.`);
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
