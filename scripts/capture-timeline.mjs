import {launchTestApp} from '../test/launch-test-app.js';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-timeline-capture-')),env={...process.env,STUDIO_TEST:'1'};delete env.ELECTRON_RUN_AS_NODE;
const app=await launchTestApp({temp,env});
try{const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:90000});await p.setViewportSize({width:1440,height:1000});
 await p.evaluate(()=>{const t=window.studioTest;t.addDocument({name:'timeline_demonstracao.json',text:JSON.stringify({namespace:'treino',root:{type:'panel',size:[320,180],controls:[{caption:{type:'label',text:'Animação de deslocamento',size:[250,24],offset:[0,-50],color:[.6,1,.5]}},{button:{type:'button',size:[150,32],controls:[{label:{type:'label',text:'Abrir Pokédex',size:['100%','100%']}}]}}]}})});t.selectItem(t.getScene().items.find(n=>n.runtimeName==='button'));});
 await p.locator('#animation-editor').click();await p.evaluate(()=>{const a=window.studioTest.animationTools;a.name='entrada_do_botao';a.model={type:'offset',play_event:'screen.enter',points:[{time:0,value:[-60,0],easing:'linear'},{time:.3,value:[8,0],easing:'out_cubic'},{time:.5,value:[0,0],easing:'out_quad'},{time:1,value:[0,-4],easing:'in_out_sine'}]};a.selectedFrame=1;a.mountTimeline();a.scrub(.3);});
 await p.locator('.keyframe-timeline').waitFor();await fs.mkdir('artifacts/revision',{recursive:true});await p.screenshot({path:'artifacts/revision/timeline-em-andamento.png'});console.log('artifacts/revision/timeline-em-andamento.png');
}finally{await app.close();if(temp.startsWith(path.join(os.tmpdir(),'studio-timeline-capture-')))await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
