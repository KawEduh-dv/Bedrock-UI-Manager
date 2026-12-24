(() => {
  const palettes={
    Minecraft:['#000000','#0000aa','#00aa00','#00aaaa','#aa0000','#aa00aa','#ffaa00','#aaaaaa','#555555','#5555ff','#55ff55','#55ffff','#ff5555','#ff55ff','#ffff55','#ffffff'],
    CSS:['#ffffff','#f5f5f5','#c0c0c0','#808080','#000000','#ff0000','#ff8c00','#ffd700','#ffff00','#008000','#00ff00','#008080','#00ffff','#0000ff','#000080','#663399','#800080','#ff00ff','#ffc0cb','#a52a2a']
  };
  function parse(value){
    if(typeof value!=='string'||!CSS.supports('color',value.trim())||/^(?:currentcolor|inherit|initial|unset|revert|var\()/i.test(value.trim()))return null;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const context=canvas.getContext('2d',{willReadFrequently:true});context.fillStyle=value;
    const canonical=context.fillStyle,hexMatch=canonical.match(/^#([\da-f]{6}|[\da-f]{8})$/i),rgbMatch=canonical.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/);
    let rgb,alpha;
    if(hexMatch){const hex=hexMatch[1];rgb=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));alpha=hex.length===8?parseInt(hex.slice(6,8),16)/255:1;}
    else if(rgbMatch){rgb=rgbMatch.slice(1,4).map(Number);alpha=rgbMatch[4]===undefined?1:Number(rgbMatch[4]);}
    else{context.fillRect(0,0,1,1);const rgba=[...context.getImageData(0,0,1,1).data];rgb=rgba.slice(0,3);alpha=rgba[3]/255;}
    const hex='#'+rgb.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('');
    return{rgb:rgb.map(n=>n/255),alpha,hex,css:alpha===1?hex:'rgba('+rgb.join(', ')+', '+Number(alpha.toFixed(4))+')'};
  }
  const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
  const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,Number(value)||0));
  function rgbToHsv(rgb){
    const [r,g,b]=rgb.map(n=>clamp(n)),max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;
    const hue=!delta?0:max===r?((g-b)/delta)%6:max===g?(b-r)/delta+2:(r-g)/delta+4;
    return{h:((hue*60)%360+360)%360,s:max?delta/max:0,v:max};
  }
  function hsvToRgb({h,s,v}){
    h=((Number(h)%360)+360)%360;s=clamp(s);v=clamp(v);const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;
    const channels=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
    return channels.map(n=>n+m);
  }
  const rgbaCss=(rgb,alpha)=>'rgba('+rgb.map(n=>Math.round(clamp(n)*255)).join(', ')+', '+clamp(alpha).toFixed(4)+')';
  window.__studioCssColor={parse,rgbToHsv,hsvToRgb};
  window.__openStudioPalette=({value='#ffffff',title='Paleta de cores',onApply})=>{
    const previous=document.getElementById('studio-color-dialog');if(previous){previous.close();previous.remove();}
    const dialog=el('dialog');dialog.id='studio-color-dialog';dialog.style.cssText='width:min(430px,calc(100vw - 32px));max-height:calc(100vh - 40px);box-sizing:border-box;overflow:auto;padding:20px';
    const style=el('style');style.textContent=`
      #studio-color-dialog *{box-sizing:border-box}#studio-color-dialog h2{font-size:18px;margin:0 0 14px}#studio-color-dialog input,#studio-color-dialog select{min-width:0;max-width:100%}
      #studio-color-dialog .color-space{display:grid;grid-template-columns:minmax(0,1fr) 24px 24px;gap:10px;height:190px}
      #studio-color-dialog .sv{position:relative;background:linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent),hsl(var(--hue),100%,50%);cursor:crosshair;touch-action:none;user-select:none;border:1px solid #78817f}
      #studio-color-dialog .sv:focus-visible{outline:2px solid #b1dc9b;outline-offset:3px}
      #studio-color-dialog .sv-dot{position:absolute;width:12px;height:12px;border:2px solid white;border-radius:50%;box-shadow:0 0 0 1px #000;transform:translate(-50%,-50%);pointer-events:none}
      #studio-color-dialog .color-track{position:relative;border:1px solid #78817f;overflow:hidden}
      #studio-color-dialog .hue-track{background:linear-gradient(to top,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)}
      #studio-color-dialog .checker{background-color:#dadada;background-image:linear-gradient(45deg,#8c8c8c 25%,transparent 25%,transparent 75%,#8c8c8c 75%),linear-gradient(45deg,#8c8c8c 25%,transparent 25%,transparent 75%,#8c8c8c 75%);background-size:12px 12px;background-position:0 0,6px 6px}
      #studio-color-dialog .alpha-paint{position:absolute;inset:0;background:linear-gradient(to top,transparent,var(--solid))}
      #studio-color-dialog .color-track input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ns-resize;writing-mode:vertical-lr;direction:rtl}
      #studio-color-dialog .color-track:focus-within{outline:2px solid #b1dc9b;outline-offset:2px}
      #studio-color-dialog .track-marker{position:absolute;left:0;width:100%;height:4px;background:white;border:1px solid black;pointer-events:none;transform:translateY(-50%)}
      #studio-color-dialog .color-value{display:grid;grid-template-columns:42px minmax(0,1fr);gap:10px;margin:14px 0 10px;align-items:center}
      #studio-color-dialog .sample{height:38px;border:1px solid #78817f;position:relative}#studio-color-dialog .sample span{position:absolute;inset:0}
      #studio-color-dialog .channels{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:14px}
      #studio-color-dialog .channels label{display:grid;gap:4px;font-size:11px;color:inherit}#studio-color-dialog .channels input{width:100%;padding:6px}
      #studio-color-dialog .swatches{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:6px;margin:10px 0}
      #studio-color-dialog .swatches button{height:26px;padding:0;border:1px solid #87908b;cursor:pointer}
      #studio-color-dialog .buttons{display:flex;gap:7px;justify-content:flex-end;flex-wrap:wrap;margin-top:12px}#studio-color-dialog .buttons button{padding:7px 10px;font-size:12px}
      #studio-color-dialog .color-status{min-height:16px;font-size:11px;margin:6px 0;overflow-wrap:anywhere}#studio-color-dialog .sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    `;
    const heading=el('h2',title),space=el('div');space.className='color-space';
    const sv=el('div');sv.id='studio-color-sv';sv.className='sv';sv.tabIndex=0;sv.setAttribute('role','group');sv.ariaLabel='Saturação e brilho';sv.setAttribute('aria-describedby','studio-color-help');
    const dot=el('span');dot.className='sv-dot';dot.ariaHidden='true';sv.append(dot);
    const help=el('p','Arraste para escolher a cor. No teclado, use as setas; Shift aumenta o passo. Os campos RGB oferecem os mesmos ajustes.');help.id='studio-color-help';help.className='sr-only';
    function track(id,label,max,classes){const box=el('div');box.className='color-track '+classes;const input=el('input');input.type='range';input.id=id;input.min='0';input.max=String(max);input.step='1';input.ariaLabel=label;const marker=el('span');marker.className='track-marker';marker.ariaHidden='true';box.append(input,marker);return{box,input,marker};}
    const hue=track('studio-color-hue','Matiz',360,'hue-track'),alpha=track('studio-color-alpha','Opacidade',100,'checker');
    const alphaPaint=el('span');alphaPaint.className='alpha-paint';alpha.box.prepend(alphaPaint);space.append(sv,hue.box,alpha.box);
    const css=el('input');css.type='text';css.id='studio-color-css';css.ariaLabel='Cor CSS ou hexadecimal';css.placeholder='#55ff55 ou rgba(85, 255, 85, 0.5)';css.autocomplete='off';css.spellcheck=false;css.style.width='100%';
    const preview=el('div');preview.className='sample checker';preview.ariaLabel='Prévia da cor';const previewPaint=el('span');preview.append(previewPaint);
    const row=el('div');row.className='color-value';row.append(preview,css);
    const channels=el('div');channels.className='channels';const fields=['R','G','B','A %'].map((label,i)=>{const wrapper=el('label',label),input=el('input');input.type='number';input.min='0';input.max=i===3?'100':'255';input.step='1';input.id='studio-color-channel-'+i;input.ariaLabel=['Vermelho','Verde','Azul','Opacidade em porcentagem'][i];wrapper.append(input);channels.append(wrapper);return input;});
    const select=el('select');select.ariaLabel='Paleta de cores';select.id='studio-color-palette-select';for(const name of [...Object.keys(palettes),'Personalizada']){const option=el('option',name);option.value=name;select.append(option);}
    select.style.width='100%';
    const swatches=el('div');swatches.className='swatches';
    const status=el('p');status.setAttribute('role','status');status.className='color-status';
    const buttons=el('div');buttons.className='buttons';const add=el('button','Guardar cor'),cancel=el('button','Cancelar'),apply=el('button','Aplicar cor');apply.id='studio-color-apply';
    let chosen=parse(value)||parse('#ffffff'),hsv=rgbToHsv(chosen.rgb),dragging=null;
    const paint=()=>{
      sv.style.setProperty('--hue',hsv.h);dot.style.left=(hsv.s*100)+'%';dot.style.top=((1-hsv.v)*100)+'%';
      hue.input.value=String(Math.round(hsv.h));hue.marker.style.top=((1-hsv.h/360)*100)+'%';
      alpha.input.value=String(Math.round(chosen.alpha*100));alpha.marker.style.top=((1-chosen.alpha)*100)+'%';
      alpha.box.style.setProperty('--solid',chosen.hex);previewPaint.style.background=chosen.css;
      chosen.rgb.forEach((n,i)=>fields[i].value=String(Math.round(n*255)));fields[3].value=String(Math.round(chosen.alpha*100));
      status.textContent=chosen.css;apply.disabled=false;add.disabled=false;css.removeAttribute('aria-invalid');
    };
    const update=(text,{keepHue=false,writeText=true}={})=>{
      if(writeText)css.value=text;const next=parse(text);apply.disabled=!next;add.disabled=!next;
      if(!next){css.setAttribute('aria-invalid','true');status.textContent='Informe uma cor CSS válida.';return;}
      chosen=next;const converted=rgbToHsv(chosen.rgb);if(!keepHue)hsv={...converted,h:converted.s?converted.h:hsv.h};paint();
    };
    const fromHsv=()=>update(rgbaCss(hsvToRgb(hsv),chosen.alpha),{keepHue:true});
    const position=event=>{const rect=sv.getBoundingClientRect();if(!rect.width||!rect.height)return;hsv.s=clamp((event.clientX-rect.left)/rect.width);hsv.v=1-clamp((event.clientY-rect.top)/rect.height);fromHsv();};
    sv.onpointerdown=event=>{if(event.button!==0)return;dragging=event.pointerId;sv.setPointerCapture(event.pointerId);sv.focus({preventScroll:true});position(event);event.preventDefault();};
    sv.onpointermove=event=>{if(dragging===event.pointerId)position(event);};
    const release=event=>{if(dragging===event.pointerId){dragging=null;if(sv.hasPointerCapture(event.pointerId))sv.releasePointerCapture(event.pointerId);}};
    sv.onpointerup=release;sv.onpointercancel=release;sv.onlostpointercapture=()=>{dragging=null;};
    sv.onkeydown=event=>{const delta=event.shiftKey?0.1:0.01;if(event.key==='ArrowLeft')hsv.s=clamp(hsv.s-delta);else if(event.key==='ArrowRight')hsv.s=clamp(hsv.s+delta);else if(event.key==='ArrowUp')hsv.v=clamp(hsv.v+delta);else if(event.key==='ArrowDown')hsv.v=clamp(hsv.v-delta);else return;event.preventDefault();fromHsv();};
    hue.input.oninput=()=>{hsv.h=Number(hue.input.value);fromHsv();};
    alpha.input.oninput=()=>update(rgbaCss(chosen.rgb,Number(alpha.input.value)/100),{keepHue:true});
    fields.forEach(field=>field.oninput=()=>{if(fields.some(input=>!input.value||!input.validity.valid)){apply.disabled=true;add.disabled=true;status.textContent='Use RGB entre 0 e 255 e opacidade entre 0 e 100.';return;}const rgb=fields.slice(0,3).map(input=>clamp(input.value,0,255)/255),opacity=clamp(fields[3].value,0,100)/100;update(rgbaCss(rgb,opacity));});
    const custom=()=>{try{const rows=JSON.parse(localStorage.getItem('studio-color-palette')||'[]');return Array.isArray(rows)?rows.filter(x=>typeof x==='string'&&parse(x)).slice(0,64):[];}catch{return[];}};
    const render=()=>{swatches.replaceChildren();for(const color of select.value==='Personalizada'?custom():palettes[select.value]){const button=el('button');button.type='button';button.title=color;button.ariaLabel='Cor '+color;button.style.background=color;button.onclick=()=>update(color);swatches.append(button);}};
    css.oninput=()=>update(css.value,{writeText:false});select.onchange=render;
    add.onclick=()=>{if(!parse(css.value))return;try{const colors=[chosen.css,...custom().filter(c=>c!==chosen.css)].slice(0,64);localStorage.setItem('studio-color-palette',JSON.stringify(colors));select.value='Personalizada';render();}catch{status.textContent='Não foi possível guardar a paleta neste perfil.';}};
    cancel.onclick=()=>dialog.close();apply.onclick=async()=>{apply.disabled=true;try{await onApply(chosen);dialog.close();}catch(e){status.textContent=e.message;apply.disabled=false;}};
    buttons.append(add,cancel,apply);dialog.append(style,heading,space,help,row,channels,select,swatches,status,buttons);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);update(chosen.css);render();dialog.showModal();return dialog;
  };
  window.__installStudioColorPalette=host=>{
    const inspector=document.getElementById('inspector');if(!inspector)return;
    const install=()=>{
      if(inspector.querySelector('#studio-inspector-color-palette'))return;
      const color=inspector.querySelector('input[aria-label^="Cor "]');if(!color)return;
      const button=el('button','Paleta de cores · CSS');button.id='studio-inspector-color-palette';button.type='button';button.style.cssText='width:100%;margin:8px 0';
      button.onclick=()=>{const scene=host.getScene(),key=host.getPreview().options?.selected,node=scene?.items.find(n=>n.key===key);if(!node)throw Error('Selecione um elemento na prévia ou na hierarquia.');const rgb=Array.isArray(node.value.color)?node.value.color:[1,1,1],initialAlpha=clamp(typeof node.value.alpha==='number'?node.value.alpha:rgb[3]??1);window.__openStudioPalette({value:rgbaCss(rgb.slice(0,3),initialAlpha),title:'Cor · '+node.runtimeName,onApply:chosen=>host.writeNodeProperties(node,{color:chosen.rgb.map(n=>Math.round(n*100000)/100000),...(chosen.alpha!==initialAlpha||rgb.length>3?{alpha:chosen.alpha}:{})})});};
      inspector.prepend(button);
    };
    new MutationObserver(install).observe(inspector,{childList:true,subtree:true});install();
  };
})();
