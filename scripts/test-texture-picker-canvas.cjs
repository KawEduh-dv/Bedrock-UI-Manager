const assert=require('node:assert/strict'),path=require('node:path');

// Runs against the currently open picker in the real packaged WebView2.
module.exports=async(page,dialog,out)=>{
 const original=page.viewportSize()||await page.evaluate(()=>({width:innerWidth,height:innerHeight}));
 const canvas=dialog.getByRole('img',{name:'Canvas da textura selecionada',exact:true});
 await canvas.waitFor();
 await page.waitForFunction(()=>document.querySelector('.texture-comparison canvas')?.width===256);
 const edit=dialog.locator('.texture-tile-edit').first(),bounds=await edit.boundingBox();
 assert(bounds&&Math.abs(bounds.width-28)<=1&&Math.abs(bounds.height-28)<=1,'packaged edit action remains a 28px square');
 await edit.focus();
 assert(await edit.evaluate(el=>document.activeElement===el),'edit action is reachable by keyboard');
 for(const width of [360,320]){
  await page.setViewportSize({width,height:800});
  const result=await canvas.evaluate(el=>{
   const parent=el.closest('.texture-comparison'),r=el.getBoundingClientRect(),p=parent.getBoundingClientRect();
   return {fits:r.left>=p.left-1&&r.right<=p.right+1&&parent.scrollWidth<=parent.clientWidth+1,touch:getComputedStyle(el).touchAction,width:r.width,height:r.height};
  });
  assert(result.fits,'entire packaged canvas fits at '+width+'px');
  assert.equal(result.touch,'auto','zoomed texture can be panned by touch');
  assert(Math.abs(result.width-result.height)<=1,'square texture preserves its aspect ratio');
 }
 const zoom=dialog.getByLabel('Zoom da textura',{exact:true});
 await zoom.evaluate(el=>{el.value='4';el.dispatchEvent(new Event('input',{bubbles:true}));});
 assert(await canvas.evaluate(el=>{const p=el.closest('.texture-comparison');p.scrollLeft=20;return p.scrollWidth>p.clientWidth&&p.scrollLeft>0;}),'zoomed texture is inspectable by scrolling');
 await zoom.evaluate(el=>{el.value='1';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.setViewportSize(original);
 await page.screenshot({path:path.join(out,'packaged-texture-canvas.png')});
 return 'packaged-texture-canvas-compact-action-responsive-zoom-and-keyboard';
};
