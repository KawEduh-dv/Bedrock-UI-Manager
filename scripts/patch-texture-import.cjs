function patchTextureImport(source) {
  const replace = (before, after) => {
    if (source.split(before).length !== 2) throw Error('Contrato de aplicação de textura mudou: ' + before);
    source = source.replace(before, after);
  };
  const start = source.indexOf('function xB(o){');
  const end = source.indexOf('const Ri=new', start);
  if (start < 0 || end < 0 || !source.slice(start, end).includes('st(r,bW(n))')) {
    throw Error('Contrato da textura do controle mudou.');
  }
  source = source.slice(0, start) + `function xB(o,importImage=false){
    const owner=j(),project=L.project,reference=o.value.texture||"",metadata={...L.textureMetadata(reference)};
    for(const key of ["nineslice_size","base_size"])if(o.value[key]!==undefined)metadata[key]=o.value[key];
    let expected=reference;
    const apply=result=>{
      const node=V.items.find(item=>item.key===o.key);
      if(j()!==owner||!node||(node.value.texture||"")!==expected)throw Error("O controle mudou. A cópia foi salva; selecione o destino novamente.");
      st(node,bW(result));expected=result.texture;
    };
    if(importImage)return qi.localImageImport({apply,project});
    return qi.open({reference,metadata,apply,project,create:!L.texturePath(reference)});
  }` + source.slice(end);
  replace('edit:pt=>xB(pt),external:bs', 'edit:pt=>xB(pt),importTexture:window.studio.platform==="android"?pt=>xB(pt,true):undefined,external:bs');
  replace('if(typeof((n=i.value)==null?void 0:n.texture)!="string")return!1;', 'if(i.value?.type!=="image"&&typeof i.value?.texture!=="string")return!1;');
  replace('g=d("Importar PNG no pack",()=>{const G=', 'g=d(o.importTexture?"Importar imagem no controle":"Importar PNG no pack",()=>{if(o.importTexture)return o.importTexture(e);const G=');
  replace('J.className="texture-image-actions",', 'J.className="texture-image-actions",o.importTexture&&(g.classList.add("texture-import-action"),g.append(document.createTextNode("Importar imagem"))),');
  replace('async importImage(){const e=We("input")', 'async importImage(){if(this.localImageImport)return this.localImageImport();const e=We("input")');
  replace('create:t=!1,apply:i,metadata:n}={}){const r=', 'create:t=!1,apply:i,metadata:n,project}={}){const r=');
  replace('if(l)l.apply=i,await this.syncDraft(l,s)', 'if(l)l.apply=i,l.project=project,await this.syncDraft(l,s)');
  replace('l={key:a,reference:e,file:r,apply:i,...e&&!t', 'l={key:a,reference:e,file:r,apply:i,project,...e&&!t');
  return source;
}

module.exports = { patchTextureImport };
