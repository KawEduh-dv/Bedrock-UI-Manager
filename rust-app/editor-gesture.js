// Keep editor pointer gestures aligned after selection changes the surrounding layout.
window.__installEditorGesture=host=>{
  const preview=host.getPreview(),canvas=preview.canvas;let pointer=null,cancelling=false;
  const editing=()=>!host.getInGame()&&!document.getElementById('interact')?.checked;
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||!editing())return;
    const drag=host.activeDrag?.();if(!drag)return;
    // The original handler has now selected the target and refreshed the Inspector.
    // Its earlier point may have used the canvas rectangle from before that refresh.
    drag.point=preview.point(event);pointer=event.pointerId;
  });
  const cancel=()=>{
    const drag=host.activeDrag?.();if(!drag||!editing()||cancelling)return;
    cancelling=true;try{
      drag.last=null;drag.lastDelta=null;drag.lastDrop=null;
      canvas.onpointerup?.(new PointerEvent('pointerup',{button:0,pointerId:pointer??1}));
      host.draw();
      if(pointer!==null&&canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);
    }finally{pointer=null;cancelling=false;}
  };
  canvas.addEventListener('pointerup',()=>{pointer=null;});
  canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('lostpointercapture',cancel);
  window.addEventListener('blur',cancel);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&host.activeDrag?.()&&editing()){event.preventDefault();event.stopImmediatePropagation();cancel();}},true);
};
