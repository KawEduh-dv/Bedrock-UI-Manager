import { bindingRows } from './reactive.js';
import { walk, children, keyOf } from './model.js';
import { evaluate, scope, expressionLexicalIssue } from './expression.js';
import { previewControlKinds } from './ui-constants.js';
import { canonicalTexture } from './resources.js';
import { parseDimension } from './dimension.js';
export const supported = new Set(previewControlKinds);
export function validate(doc, registry, assets = null, spellings = null) {
  if (!doc.valid) return doc.issues;
  const result = [];
  const add = (node, message, severity = 'warning', prop) => {
    const path = prop ? [...node.path, prop] : node.path;
    const offset = doc.offset(path),
      before = doc.text.slice(0, offset).split('\n');
    result.push({ severity, message, path, offset, line: before.length, column: before.at(-1).length + 1 });
  };
  const scopes = new Map();
  for (const n of walk(doc.data)) {
    const inherited = scopes.get(keyOf(n.path.slice(0, -3))) || {},
      local = scope(inherited, n.value);
    const resolved = registry.resolve(n.name, n.value, doc.data, new Set(), local, {}, n.path),
      vars = scope(inherited, resolved.value);
    scopes.set(keyOf(n.path), vars);
    const v = Object.fromEntries(
      Object.entries(resolved.value).map(([key, value]) => [key, evaluate(value, vars)]),
    );
    if (v.anim_type) {
      if (
        typeof v.play_event === 'string' &&
        v.play_event &&
        v.play_event === v.reset_event &&
        v.play_event === v.end_event
      ) {
        add(
          n,
          'Início, reset e fim da animação usam o mesmo evento (' +
            v.play_event +
            '). Revise os disparos e os controles que recebem esse evento; isso pode interferir na repetição ou nas ações de navegação. A definição foi preservada.',
          'warning',
          'end_event',
        );
        result.at(-1).code = 'animation.events.same-trigger';
        result.at(-1).recommendation =
          'Compare os eventos com a versão original. Esta advertência identifica uma combinação suspeita, não comprova falha nativa; o aplicativo não altera os eventos automaticamente.';
      }
      continue;
    }
    resolved.warnings.filter(m => !m.includes('Referência não resolvida: $')).forEach(m => add(n, m));
    if (
      v.type === 'image' &&
      typeof v.texture === 'string' &&
      /^#[\w.]+$/.test(v.texture) &&
      !bindingRows(resolved.value, vars).some(
        b =>
          evaluate(b.ignored, vars) !== true &&
          evaluate(b.binding_type, vars) !== 'none' &&
          evaluate(b.binding_condition, vars) !== 'none' &&
          evaluate(b.target_property_name || b.binding_name_override || b.binding_name, vars) === '#texture',
      )
    ) {
      add(
        n,
        'Textura por binding ' +
          v.texture +
          ' sem ligação explícita à propriedade #texture. A prévia pode resolver o valor mesmo sem essa ligação nativa.',
        'warning',
        'texture',
      );
      result.at(-1).code = 'compatibility.texture-binding-target';
      result.at(-1).recommendation =
        'Conecte o resultado calculado a #texture com um binding view, ou binding_name_override apropriado. Confira no Minecraft; o arquivo foi preservado.';
    }
    if (Object.hasOwn(n.value, 'orientation') && supported.has(v.type) && v.type !== 'stack_panel')
      add(
        n,
        'orientation não pertence ao tipo efetivo ' +
          v.type +
          '; o Minecraft pode emitir Unknown property [orientation]. A propriedade foi preservada.',
        'warning',
        'orientation',
      );
    if (v.type === 'custom' && ['animated_gif_renderer', 'splash_text_renderer'].includes(v.renderer))
      add(
        n,
        v.renderer +
          ': renderizador nativo ainda não implementado; recursos e estado do jogo são necessários.',
        'info',
        'renderer',
      );
    if (!v.type && (!n.name.includes('@') || /^[$#(]/.test(n.name.split('@')[1])))
      add(n, 'Tipo fornecido por parâmetro, herança ou instância; definição preservada.', 'info');
    else if (!supported.has(v.type))
      add(n, 'Renderização não implementada: ' + (v.type || 'tipo não resolvido'));
    // Native toggle templates use [] as the optional UV/default sentinel.
    // Check the resolved value while preserving the parameter at its source.
    for (const prop of ['size', 'offset', 'uv', 'uv_size', 'grid_dimensions'])
      if (
        v[prop] !== undefined &&
        !(typeof v[prop] === 'string' && /^[$(@]/.test(v[prop])) &&
        !(prop.startsWith('uv') && Array.isArray(v[prop]) && v[prop].length === 0) &&
        (!Array.isArray(v[prop]) || v[prop].length !== 2)
      ) {
        if (typeof v[prop] === 'string' && v[prop].startsWith('#'))
          add(
            n,
            prop + ': vetor depende de binding de runtime não fornecido (' + v[prop] + ').',
            'warning',
            prop,
          );
        else add(n, prop + ' precisa de dois valores ou uma variável.', 'error', prop);
      }
    // Medida que a prévia não lê cai no valor padrão sem aviso nenhum na tela.
    for (const prop of ['size', 'offset'])
      if (Array.isArray(v[prop]) && v[prop].length === 2)
        v[prop].forEach((axis, index) => {
          if (
            typeof axis === 'string' &&
            !/^[#$(@]/.test(axis.trim()) &&
            !(prop === 'size' && axis.trim() === 'default') &&
            !parseDimension(axis)
          )
            add(
              n,
              prop +
                ': medida não reconhecida no eixo ' +
                (index ? 'Y' : 'X') +
                ' (' +
                JSON.stringify(axis) +
                '). A prévia usa o valor padrão.',
              'warning',
              prop,
            );
        });
    if (
      v.controls !== undefined &&
      !Array.isArray(v.controls) &&
      !(typeof v.controls === 'string' && v.controls.startsWith('$'))
    )
      add(n, 'controls precisa ser uma lista ou variável de controles.', 'error', 'controls');
    const names = new Set();
    for (const c of children(n)) {
      const name = c.name.split('@')[0];
      if (names.has(name))
        add(
          c,
          'Identificador duplicado entre irmãos: ' + name + '; o endereçamento por nome pode ser ambíguo.',
          'warning',
        );
      names.add(name);
    }
    for (const prop of ['animation_reset_name', 'collection_name'])
      if (v[prop] !== undefined)
        add(n, prop + ': preservado; comportamento dinâmico do motor não executado na prévia.', 'info', prop);
    if (v.type === 'button')
      add(n, 'Botão: aparência aproximada; eventos e estados do jogo não são executados.', 'info');
    // Inspect local binding declarations, so navigation points at the original
    // expression and inherited declarations are not reported once per instance.
    if (Array.isArray(n.value.bindings))
      for (const [index, binding] of n.value.bindings.entries()) {
        const expression = binding?.source_property_name,
          issue = expressionLexicalIssue(expression);
        if (issue) {
          add(
            n,
            'Expressão preservada, mas a prévia não interpreta este trecho: ' +
              issue.token +
              '. Isso não confirma erro no pack nem compatibilidade no Minecraft.',
            'warning',
          );
          const entry = result.at(-1);
          entry.path = [...n.path, 'bindings', index, 'source_property_name'];
          entry.offset = doc.offset(entry.path);
          const before = doc.text.slice(0, entry.offset).split('\n');
          entry.line = before.length;
          entry.column = before.at(-1).length + 1;
          entry.code = 'preview.expression-token';
          entry.recommendation =
            'Confira o resultado no Minecraft da versão-alvo. A expressão original foi preservada; fornecer dados simulados não adiciona suporte a essa sintaxe.';
        }
      }
    for (const [prop, value] of Object.entries(v)) {
      if (
        typeof value === 'string' &&
        (value.startsWith('#') || value.startsWith('(')) &&
        evaluate(value, vars) === value
      )
        add(n, prop + ': binding/expressão pode depender do contexto do jogo.', 'info', prop);
    }
    if (typeof v.texture === 'string' && v.texture && !/^[$#(]/.test(v.texture) && assets) {
      if (!assets.has(canonicalTexture(v.texture)))
        add(n, 'Textura não encontrada nas fontes de recursos: ' + v.texture, 'warning', 'texture');
      else if (unprovenTextureForm(v.texture, spellings)) {
        add(n, 'Caminho de textura fora do padrão: ' + v.texture, 'warning', 'texture');
        result.at(-1).code = 'compatibility.texture-path-form';
        result.at(-1).recommendation =
          'A prévia encontra o arquivo, mas confira no Minecraft: o jogo pode não aceitar esta forma. Escreva o caminho a partir da raiz do pack, com barras normais, a mesma caixa do arquivo e sem acentos ou espaços, que nenhum caminho dos samples oficiais usa.';
      }
    }
  }
  return result;
}
// The official samples only show relative paths with forward slashes, with or without the extension,
// and no name in them has an accent or a space.
function unprovenTextureForm(reference, spellings) {
  const canonical = canonicalTexture(reference);
  return (
    /^\.?\/|\\|[^\x21-\x7e]/.test(reference) ||
    reference.replace(/\.(png|jpe?g|tga)$/i, '') !== (spellings?.get(canonical) ?? canonical)
  );
}
