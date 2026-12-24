// Chaves das definições de uma cadeia `next` no arquivo. Gravar uma cadeia reaproveita as chaves que ela já
// tinha, inclusive a forma `nome@namespace.base`, e só cria nome para segmento novo. O que deixou de ser
// usado e não tem mais referência sai do arquivo.
export const shortName = key => String(key).split('@')[0];

// Chave escrita no arquivo para o nome curto: a própria, ou `nome@base` quando a definição é herdada.
export function definitionKey(data, name) {
  if (Object.hasOwn(data, name)) return name;
  return Object.keys(data).find(key => key.includes('@') && shortName(key) === name) ?? name;
}

// Nomes curtos dos segmentos da cadeia que a faixa edita, na ordem da cadeia. Posição vazia: o segmento
// mora em outro arquivo ou ainda não existe. Faixa que mudou de nome não reaproveita nada, porque a
// definição antiga continua valendo para os outros usos.
//
// `reread` (opcional) devolve a cadeia lida de novo em `data`. Ele é chamado quando a cadeia guardada
// aponta para outro objeto: gravar outra faixa relê o texto e troca o objeto do arquivo, e sem reler a
// faixa herdada perdia os segmentos (e `nome@base` ganhava uma chave `nome` ao lado).
export function chainSegmentNames(track, data, reread) {
  if (track.segments?.head === track.name) return [...track.segments.names];
  let chain = track.model?.chain;
  if (reread && Array.isArray(chain) && chain.length && chain[0].data !== data) {
    try {
      chain = reread();
    } catch {
      // A referência não resolve mais: nenhum segmento é reaproveitado.
      return [];
    }
  }
  if (
    !Array.isArray(chain) ||
    !chain.length ||
    chain[0].data !== data ||
    shortName(chain[0].name) !== track.name
  )
    return [];
  return chain.map(definition => (definition.data === data ? shortName(definition.name) : undefined));
}

// Chave `filho@ns.nome` herda de `@ns.nome`: a base continua em uso enquanto a chave existir.
function inherited(key, references, found) {
  const at = key.indexOf('@'),
    name = at < 0 ? undefined : references.get('@' + key.slice(at + 1));
  if (name) found.add(name);
}

function mentioned(value, references, found) {
  if (typeof value === 'string') {
    const name = references.get(value);
    if (name) found.add(name);
  } else if (Array.isArray(value)) for (const item of value) mentioned(item, references, found);
  else if (value && typeof value === 'object')
    for (const [key, item] of Object.entries(value)) {
      inherited(key, references, found);
      mentioned(item, references, found);
    }
}

// Candidatos que ninguém fora do próprio grupo de candidatos referencia, neste arquivo (com as trocas de
// `replaced`, onde `undefined` é chave apagada) ou em outro documento. Devolve as chaves do arquivo.
export function unreferencedDefinitions({ data, candidates, replaced = {}, documents = [] }) {
  const namespace = data.namespace,
    keys = new Map();
  for (const name of candidates) {
    const key = definitionKey(data, name);
    if (Object.hasOwn(data, key) && !Object.hasOwn(replaced, key)) keys.set(name, key);
  }
  const free = new Set(keys.keys()),
    view = { ...data, ...replaced },
    others = documents.filter(document => document !== data);
  for (let changed = true; changed && free.size; ) {
    changed = false;
    const references = new Map();
    for (const name of free) {
      references.set('@' + namespace + '.' + name, name);
      references.set('@' + name, name);
    }
    const freeKeys = new Set([...free].map(name => keys.get(name))),
      found = new Set();
    for (const [key, value] of Object.entries(view))
      if (value !== undefined && !freeKeys.has(key)) {
        inherited(key, references, found);
        mentioned(value, references, found);
      }
    for (const document of others)
      mentioned(document, new Map([...references].filter(([reference]) => reference.includes('.'))), found);
    for (const name of found) if (free.delete(name)) changed = true;
  }
  return [...free].map(name => keys.get(name));
}

// Segmentos locais depois da cabeça, seguindo `next` até sair do arquivo ou voltar a um já visto.
export function localChainSegments(data, head) {
  const names = [],
    seen = new Set([head]);
  let value = data[definitionKey(data, head)];
  while (value && typeof value.next === 'string') {
    const id = value.next.replace(/^@/, ''),
      dot = id.indexOf('.'),
      namespace = dot < 0 ? data.namespace : id.slice(0, dot),
      name = dot < 0 ? id : id.slice(dot + 1);
    if (namespace !== data.namespace || seen.has(name)) break;
    const key = definitionKey(data, name);
    if (!Object.hasOwn(data, key)) break;
    seen.add(name);
    names.push(name);
    value = data[key];
  }
  return names;
}
