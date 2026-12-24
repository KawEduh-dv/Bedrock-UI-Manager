// Transient JSON UI input dragging. Layout coordinates change; project JSON does not.
(() => {
  const axes=new Set(['horizontal','vertical','both']);
  const types=new Set(['input_panel','button','toggle','dropdown','slider','slider_box','scrollbar_box']);
  const resolve=(value,vars)=>{for(let i=0;i<8&&typeof value==='string'&&/^[#$]/.test(value)&&Object.hasOwn(vars||{},value);i++)value=vars[value];return value;};
  const accepts=item=>item&&types.has(item.value.type)&&axes.has(resolve(item.value.draggable,item.vars))&&item.value.enabled!==false&&item.value.visible!==false&&!item.hidden&&!item.stateHidden&&!item.editorHidden&&(item.alpha??1)>0&&Array.isArray(item.value.button_mappings)&&item.value.button_mappings.some(m=>resolve(m.from_button_id,item.vars)==='button.menu_select'&&resolve(m.to_button_id,item.vars)==='button.menu_select'&&m.mapping_type==='pressed');
  const delta=(axis,dx,dy)=>({x:axis==='vertical'?0:dx,y:axis==='horizontal'?0:dy});
  window.__createIngameDrag=host=>{
    const canvas=host.getPreview().canvas,documents=new WeakMap(),applied=new WeakMap();let active=null,frame=0,currentDocument=null;
    const enabled=()=>host.getInGame()||document.getElementById('interact')?.checked;
    const offsets=()=>{const doc=host.getDocument();if(doc!==currentDocument){active=null;currentDocument=doc;}if(!documents.has(doc))documents.set(doc,new Map());return documents.get(doc);};
    const restore=scene=>{for(const item of scene?.items||[]){const prior=applied.get(item);if(prior){if(item.x===prior.x)item.x-=prior.dx;if(item.y===prior.y)item.y-=prior.dy;item.clip=prior.clip;applied.delete(item);}}if(!enabled()&&currentDocument)documents.delete(currentDocument);};
    const sum=item=>{let x=0,y=0;for(let p=item,n=0;p&&n++<128;p=p.parent){const d=offsets().get(p.key);if(d){x+=d.x;y+=d.y;}}return{x,y};};
    const apply=scene=>{if(!enabled())return;for(const item of scene?.items||[]){const d=sum(item);if(!d.x&&!d.y)continue;const clip=item.clip;item.x+=d.x;item.y+=d.y;applied.set(item,{dx:d.x,dy:d.y,x:item.x,y:item.y,clip});}};
    const paint=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;host.draw(host.getScene());});};
    const inside=(item,p)=>p.x>=item.x&&p.x<=item.x+item.w&&p.y>=item.y&&p.y<=item.y+item.h&&(!item.clip||p.x>=item.clip.x&&p.y>=item.clip.y&&p.x<=item.clip.x+item.clip.w&&p.y<=item.clip.y+item.clip.h);
    canvas.addEventListener('pointerdown',event=>{
      if(!enabled()||event.button!==0)return;const scene=host.getScene();if(!scene)return;const point=host.getPreview().point(event);
      const hit=host.interactions.hit(scene.items,point);
      const item=[...scene.items].reverse().find(n=>n===hit||accepts(n)&&inside(n,point));
      if(!accepts(item)||!inside(item,point))return;const previous=offsets().get(item.key)||{x:0,y:0};
      active={document:host.getDocument(),key:item.key,axis:resolve(item.value.draggable,item.vars),point,start:previous,origin:{x:item.x,y:item.y},pointer:event.pointerId,moved:false};
      host.interactions.down(item);canvas.setPointerCapture(event.pointerId);event.preventDefault();event.stopImmediatePropagation();paint();
    },true);
    canvas.addEventListener('pointermove',event=>{
      if(!active||event.pointerId!==active.pointer)return;if(!enabled()||host.getDocument()!==active.document){active=null;return;}
      const scene=host.getScene(),item=scene.items.find(n=>n.key===active.key);if(!accepts(item)){active=null;host.interactions.cancel();return;}
      const point=host.getPreview().point(event),d=delta(active.axis,point.x-active.point.x,point.y-active.point.y);
      let x=active.start.x+d.x,y=active.start.y+d.y;
      if(item.value.contained===true&&item.parent){const parent=item.parent;const nextX=active.origin.x+d.x,nextY=active.origin.y+d.y;x=active.start.x+Math.max(parent.x,Math.min(parent.x+parent.w-item.w,nextX))-active.origin.x;y=active.start.y+Math.max(parent.y,Math.min(parent.y+parent.h-item.h,nextY))-active.origin.y;if(active.axis==='horizontal')y=active.start.y;if(active.axis==='vertical')x=active.start.x;}
      active.moved||=Math.hypot(d.x,d.y)>=1;offsets().set(item.key,{x,y});event.preventDefault();event.stopImmediatePropagation();paint();
    },true);
    const finish=event=>{if(!active||event.pointerId!==active.pointer)return;const moved=active.moved;active=null;if(moved||event.type==='pointercancel'){host.interactions.cancel();event.preventDefault();event.stopImmediatePropagation();paint();}if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);};
    canvas.addEventListener('pointerup',finish,true);canvas.addEventListener('pointercancel',finish,true);
    const abandon=()=>{if(active){active=null;host.interactions.cancel();paint();}};
    canvas.addEventListener('lostpointercapture',abandon);window.addEventListener('blur',abandon);
    return{restore,apply,reset(){active=null;if(currentDocument)documents.delete(currentDocument);restore(host.getScene());}};
  };
  window.__ingameDragRules={accepts,delta};
})();
