"""Extract factual identifiers/types/enums from a local Bedrock Wiki Markdown snapshot.
No prose descriptions are redistributed. Source text is read as data, never executed.
"""
import json,re,sys,hashlib
from pathlib import Path
# The description cell also quotes property and control names in backticks
# ("same as `anchor_from`", "only in `stack_panel`"). Those are references,
# not values: drop them, except where the values really are those names.
# Kept pairs are real values that share a name, confirmed in the samples
# (binding_condition "visible", focus mode "contained") or listed by the wiki.
ENUMS_OF_NAMES={'anim_type','renderer','type'}
REAL_VALUES={'binding_condition':{'visible'},**{'focus_navigation_mode_'+side:{'custom','contained'} for side in ('left','right','up','down')}}
def clean_enums(properties,type_names):
 names=set(properties)|set(type_names)
 for name,rows in properties.items():
  if name in ENUMS_OF_NAMES:continue
  for row in rows:
   if 'values' not in row:continue
   row['values']=[v for v in row['values'] if v not in names or v in REAL_VALUES.get(name,())]
   if not row['values']:del row['values'];row['kind']='string'
 return properties
if sys.argv[1:]==['--clean']:
 # Reapply the filter to the saved catalog when the wiki snapshot is not at hand.
 target=Path('src/wiki-ui-catalog.json');saved=json.loads(target.read_text(encoding='utf-8'))
 clean_enums(saved['properties'],saved['typeSections'])
 target.write_text(json.dumps(saved,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');sys.exit(0)
source=Path(sys.argv[1]);text=source.read_text(encoding='utf-8');major=section=sub='';header=[];properties={};type_sections={};symbols=[];renderers=[]
def slug(s):return re.sub(r'[^a-z0-9 -]','',s.lower()).strip().replace(' ','-')
for line in text.splitlines():
 m=re.match(r'^(#{2,4}) (.+)',line)
 if m:
  level=len(m[1]);name=m[2];header=[]
  if level==2:major=name;section=sub=''
  elif level==3:section=name;sub=''
  else:sub=name
  continue
 if major in ['Hardcoded Hyperlinks','Hardcoded Button IDs','Hardcoded Collection Names','Hardcoded Binding Names','Settings','Global Variables']:
  for name in re.findall(r'`([^`\n]+)`',line):
   if re.fullmatch(r'[#$]?[A-Za-z_][\w.:/-]*',name):symbols.append({'name':name,'group':major,'section':section,'scope':sub})
 if not line.startswith('|'):continue
 cells=[c.strip().replace('\\|','|') for c in re.split(r'(?<!\\)\|',line)[1:-1]]
 if not cells or all(re.fullmatch(r'[: -]*',c) for c in cells):continue
 if cells[0] in ['Name','Property Name','Animation Property Name'] or cells[0].startswith('Properties'):header=cells;continue
 if major=='UI Elements' and len(cells)>=3 and re.fullmatch(r'[a-z_]+',cells[0]):type_sections[cells[0]]=re.findall(r'#([^)]*)\)',cells[2]);continue
 if major=='Properties' and sub=='Renderers' and cells and re.fullmatch(r'[a-z_0-9]+',cells[0].strip('`')):renderers.append(cells[0].strip('`'));continue
 if not (major in ['Properties','Animations','Property Bag'] and header and header[0] in ['Property Name','Animation Property Name','Name']):continue
 name=cells[0].strip('`');
 if not re.fullmatch(r'[#]?[a-z_][\w]*',name):continue
 raw_type=cells[1];enum=list(dict.fromkeys(re.findall(r'`([^`]+)`',cells[-1]))) if raw_type=='enum' else []
 kind='enum' if enum else 'array' if ('[]' in raw_type or 'array' in raw_type.lower() or raw_type.startswith('Vector of')) else 'vector' if raw_type.startswith('Vector') else 'number' if raw_type in ['int','float','number','unsigned int'] else 'boolean' if raw_type=='boolean' else 'object' if raw_type=='object' else 'string' if raw_type=='string' else 'contextual'
 group=slug(section) if major=='Properties' else slug(major);context=slug(sub) if sub else group
 row={'group':group,'context':context,'kind':kind}
 if kind=='vector':
  shape=re.search(r'\[([^]]+)\]',raw_type)
  if shape:row['components']=[v.strip() for v in shape[1].split(',')]
 if enum:row['values']=enum
 if 'Default Value' in header:
  raw=cells[header.index('Default Value')].strip('` ')
  try:row['default']=json.loads(raw)
  except (ValueError,TypeError):pass
 if 'legacy' in (section+' '+sub).lower():row['legacy']=True
 if major=='Property Bag' or sub=='Specific Properties':
  row['context']='custom-specific' if sub=='Specific Properties' else 'property-bag';row['constraints']=re.findall(r'(type|renderer)\[([^]]+)\]',cells[2] if len(cells)>2 else '');row['renderers']=re.findall(r'`([^`]+)`',cells[2]) if sub=='Specific Properties' else []
 properties.setdefault(name,[]).append(row)
clean_enums(properties,type_sections)
result={'source':'https://wiki.bedrock.dev/json-ui/json-ui-documentation','sourceSHA256':hashlib.sha256(source.read_bytes()).hexdigest(),'retrievedOn':'2026-10-25','typeSections':type_sections,'properties':properties,'renderers':list(dict.fromkeys(renderers)),'symbols':list({(r['name'],r['group'],r['section'],r['scope']):r for r in symbols}.values())}
Path('src/wiki-ui-catalog.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'properties':len(properties),'types':len(type_sections),'renderers':len(result['renderers']),'symbols':len(result['symbols'])}))

translations=Path('src/i18n/app.en.json');dictionary=json.loads(translations.read_text(encoding='utf-8'))
for name,rows in properties.items():
 row=next((r for r in rows if not r.get('legacy')),rows[0]);dictionary.setdefault('Propriedade '+name+' · '+row['group']+' · catálogo Bedrock Wiki','Property '+name+' · '+row['group']+' · Bedrock Wiki catalog')
translations.write_text(json.dumps(dictionary,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
