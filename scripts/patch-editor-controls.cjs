function patchEditorControls(source) {
  const patch = (search, replace) => {
    const matches = typeof search === 'string' ? source.split(search).length - 1
      : [...source.matchAll(new RegExp(search.source, 'g'))].length;
    if (matches !== 1) throw Error('Editor controls: expected one match for ' + search);
    source = source.replace(search, replace);
  };

  patch(/let gi;z\("viewport"\)\.oncontextmenu=it\(o=>\{o\.preventDefault\(\),oZ\(o\)\}\);.*?z\("viewport"\)\.addEventListener\("pointercancel",_I\);/,
    'installPreviewPan(z("viewport"),{camera:()=>ki.current?.camera,move:(x,y)=>{Su=!0;ki.pan(x,y);bw()},context:it(oZ)});');
  patch('e.append(_)}(g=this.host)', 'e.append(_)}e.append(createControlSettings());(g=this.host)');
  patch('reset(){this.values=Sy()', 'reset(){resetEditorControls();this.values=Sy()');
  patch('this.listener("keydown",n=>this.loadingKey(n))', 'installCodeControls(this),this.listener("keydown",n=>this.loadingKey(n))');
  patch(',n=Vl(e);if(n){e.preventDefault(),this.host[n]();return}', ';');
  patch(/for\(const\[c,d\]of\[\[t\.KeyMod\.CtrlCmd\|t\.KeyCode\.KeyB,.*?e\.addCommand\(c,.*?(?=this\.disposables\.push\(t\.editor\.registerCommand)/, '');

  patch(/if\(!e&&\(o\.ctrlKey\|\|o\.metaKey\)&&!o\.shiftKey&&!o\.altKey&&o\.key\.toLowerCase\(\)==="b"\).*?(?=else if\(!t&&!Nt&&!o\.altKey)/,
    'const shortcut=shortcutAction(o);if(!e&&shortcut==="panels")o.preventDefault(),zt.toggleSidebars();'+
    'else if((!e||ko?.dialog.open)&&(shortcut==="save"||shortcut==="saveAs")){o.preventDefault();if(o.repeat)return;'+
    'if(ko?.dialog.open)await ko.saveFromKey();else await(shortcut==="saveAs"?zf():vn())}'+
    'else if(!e&&shortcut==="open")o.preventDefault(),await gI();'+
    'else if(!e&&shortcut==="close")o.preventDefault(),o.repeat||ra(Hr);'+
    'else if((!t||XX(o.target))&&(shortcut==="redo"||shortcut==="undo"))o.preventDefault(),shortcut==="redo"?Ss():ks();'+
    'else if(!t&&["copy","cut","paste"].includes(shortcut))o.preventDefault(),shortcut==="paste"?yc():ga(shortcut==="cut");'+
    'else if(!t&&shortcut==="duplicate")o.preventDefault(),Du();'+
    'else if(!e&&shortcut==="suggestions")o.preventDefault(),z("code-completion").click();');
  patch('else!t&&o.key==="Delete"&&Tu()', 'else if(!t&&shortcut==="remove")o.preventDefault(),Tu()');
  patch('e.button===1||e.button===2||this.panKey','texturePanButton(e.button)||(e.button===0&&this.panKey)');
  patch('e.preventDefault();return}const t=this.point(e);','e.preventDefault();return}if(e.button!==0)return;const t=this.point(e);');
  patch('if((e.ctrlKey||e.metaKey)&&["z","y","s"].includes(e.key.toLowerCase())&&!t){e.preventDefault(),e.key.toLowerCase()==="s"?this.run(()=>this.save(!1)):(this.finishGesture(),e.key.toLowerCase()==="y"||e.shiftKey?this.model.redo():this.model.undo(),this.refresh());return}',
    'const action=shortcutAction(e);if(!t&&(action==="undo"||action==="redo")){e.preventDefault();this.finishGesture();this.model[action]();this.refresh();return}');
  patch('const i=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&{a:"all",c:"copy",x:"cut",v:"paste"}[i]){e.preventDefault(),this.run(()=>this.editRegion({a:"all",c:"copy",x:"cut",v:"paste"}[i]));return}if(e.key==="Delete"&&this.model.selection)',
    'const region=(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="a"?"all":action;if(["all","copy","cut","paste"].includes(region)){e.preventDefault();this.run(()=>this.editRegion(region));return}if(action==="remove"&&this.model.selection)');
  patch('gr.ready=!0,', 'gr.ready=!0,updateShortcutHints(),');
  return 'import {createControlSettings,installCodeControls,installPreviewPan,resetEditorControls,shortcutAction,texturePanButton,updateShortcutHints} from "../editor-controls.js";\n' + source;
}

module.exports = { patchEditorControls };
