export const documentationBase='https://wiki.bedrock.dev/json-ui/json-ui-documentation';
const sections={
 'element-types':['type'],
 control:['visible','enabled','ignored','layer','alpha','propagate_alpha','clips_children','allow_clipping','property_bag','controls'],
 layout:['size','offset','anchor_from','anchor_to','min_size','max_size','grid_position'],
 'data-binding':['bindings','binding_name','binding_name_override','binding_type','binding_condition','binding_collection_name','source_control_name','source_property_name','target_property_name'],
 'stack-panel':['orientation'],
 grid:['grid_dimensions','grid_item_template','grid_dimension_binding'],
 sprite:['texture','uv','uv_size','bilinear','keep_ratio','nineslice_size','tiled','base_size'],
 text:['text','localize','font_size','font_scale_factor','text_alignment','shadow'],
 button:['default_control','hover_control','pressed_control','locked_control'],
 toggle:['checked_control','unchecked_control','toggle_default_state','radio_toggle_group','toggle_name'],
 input:['button_mappings','from_button_id','to_button_id','mapping_type'],
 collection:['collection_name','collection_index'],
 animations:['anims','anim_type','from','to','duration','easing','next','play_event','reset_event','end_event','start_event','reversible','fps','frame_count','frame_step','initial_uv']
};
export function documentationURL(property){
 const key=String(property||'');if(!/^[#$]?[a-z_]*$/.test(key))throw Error('Propriedade inválida.');
 const section=Object.entries(sections).find(([,properties])=>properties.includes(key))?.[0];
 return documentationBase+(section?'#'+section:'');
}
// Sites aceitos como fonte online. A Biblioteca e a ajuda mandam o mesmo endereço que mostram;
// qualquer outro destino é recusado aqui, no processo principal.
export const documentationHosts=Object.freeze(['wiki.bedrock.dev','github.com','learn.microsoft.com']);
export function documentationTarget(value){
 const text=String(value??'');
 if(!/^[a-z][a-z0-9+.-]*:/i.test(text))return documentationURL(text);
 let url;try{url=new URL(text);}catch{throw Error('Endereço de documentação inválido.');}
 if(url.protocol!=='https:'||url.username||url.password||url.port||!documentationHosts.includes(url.hostname))throw Error('Endereço de documentação não permitido: '+url.hostname);
 return url.href;
}
