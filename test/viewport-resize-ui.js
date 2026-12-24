import {launchWebBrowser,serveBuild} from './environment.js';
import assert from 'node:assert/strict';

const web=await serveBuild(),browser=await launchWebBrowser();
try{
 const page=await browser.newPage({viewport:{width:1600,height:1000}});
 await page.addInitScript(()=>localStorage.setItem('bedrock-onboarding-v1',JSON.stringify({dismissed:true})));
 await page.goto(web.url);
 await page.waitForFunction(()=>window.studioTest?.ready);
 const home=page.locator('#workspace-home');
 if(await home.isVisible())await home.getByRole('button',{name:/Voltar ao editor|Back to editor/i}).click();
 const source=await page.evaluate(()=>window.studioTest.getDocument().text);
 const options = page.locator('.studio-preview-options');
 await options.locator(':scope > summary').click();
 await page.locator('#preview-options-tab-viewport').click();
 await page.locator('#viewport-preset').selectOption('4:3');
 await page.locator('#viewport-aspect').check();
 await options.locator(':scope > summary').click();
 assert.equal(await page.locator('#width').inputValue(),'480');
 assert.equal(await page.locator('#height').inputValue(),'360');
 await page.locator('#fit').click();
 const box=await page.locator('#viewport-resize-handle').boundingBox();
 assert(box,'viewport resize handle is visible');
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
 await page.mouse.down();
 await page.mouse.move(box.x+box.width/2+60,box.y+box.height/2+30,{steps:4});
 await page.mouse.up();
 await page.waitForFunction(()=>Number(document.querySelector('#width').value)>480&&Number(document.querySelector('#height').value)>360);
 const width = Number(await page.locator('#width').inputValue());
 const height = Number(await page.locator('#height').inputValue());
 assert(Math.abs(height - width * 3 / 4) <= 1, 'drag retains selected aspect ratio');
 assert.equal(await page.evaluate(()=>window.studioTest.getDocument().text),source,'viewport simulation must not write JSON');
 assert.equal(await page.locator('#viewport-preset').inputValue(),'custom');
 // Fit in the same event turn as a change of preview panel width. Previously
 // the next camera sync reapplied half the width change, cutting off the canvas.
 await page.evaluate(()=>{document.getElementById('visual').click();document.getElementById('fit').click();});
 await page.evaluate(()=>{document.getElementById('split').click();document.getElementById('fit').click();});
 await page.waitForFunction(()=>{
  const viewport=document.getElementById('viewport').getBoundingClientRect();
  const canvas=document.getElementById('canvas').getBoundingClientRect();
  return Math.abs((canvas.left+canvas.right-viewport.left-viewport.right)/2)<2&&Math.abs((canvas.top+canvas.bottom-viewport.top-viewport.bottom)/2)<2;
 });
 const cameraZoom = Number(await page.locator('#zoom').inputValue());
 const canvas = await page.locator('#canvas').boundingBox();
 assert(canvas, 'canvas is visible before Ctrl+wheel');
 await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
 await page.keyboard.down('Control');
 try {
  await page.mouse.wheel(0, -140);
  await page.waitForFunction(previous => Number(document.getElementById('zoom').value) > previous, cameraZoom);
 } finally {
  await page.keyboard.up('Control');
 }
 assert.equal(await page.evaluate(()=>window.studioTest.getDocument().text),source);
 console.log('PASS viewport UI: aspect, drag resize, Ctrl+wheel zoom and unchanged source JSON');
}finally{await browser.close();await web.close();}
