// Excluir e duplicar vários controles declarados no mesmo arquivo num único passo de
// desfazer. Os caminhos chegam já sem ancestral e descendente juntos (selectionRoots).
import { get } from './model.js';

// Ordem que não invalida caminhos: dentro da mesma lista, o índice maior primeiro.
function compareDescending(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    if (typeof a[i] === 'number' && typeof b[i] === 'number') return b[i] - a[i];
    return String(b[i]).localeCompare(String(a[i]));
  }
  return b.length - a.length;
}
/**
 * Patches que removem cada controle declarado em `paths`.
 *
 * Exemplo: `removalPatches(doc.data, [['main','controls',0,'a'], ['main','controls',2,'b']])`
 * remove `b` antes de `a`, e o índice de `a` continua certo.
 * Exemplo: `doc.editMany(removalPatches(doc.data, caminhos))` grava tudo como um só passo.
 *
 * Aviso: caminho de definição na raiz (`['nome']`) remove a definição inteira; quem chama
 * confere antes se alguém depende dela.
 * Aviso: não aceita caminho que não existe no arquivo, porque a entrada errada sumiria.
 */
export function removalPatches(data, paths) {
  const patches = [];
  for (const path of [...paths].sort(compareDescending)) {
    if (get(data, path) === undefined) throw Error('Um dos controles selecionados não está neste arquivo.');
    if (path.length === 1) {
      patches.push({ path, value: undefined });
      continue;
    }
    const parent = path.slice(0, -2),
      index = path.at(-2),
      entry = { ...get(data, parent)[index] };
    delete entry[path.at(-1)];
    patches.push({ path: [...parent, index], value: Object.keys(entry).length ? entry : undefined });
  }
  return patches;
}
const baseName = name => name.split('@')[0];
/**
 * Patches que inserem uma cópia logo depois de cada controle, com nome livre.
 *
 * Exemplo: `duplicationPlan(doc.data, [caminhoA, caminhoB]).patches` cria `a_copy` e `b_copy`.
 * Exemplo: `plan.copies[i]` diz o caminho final da cópia do controle `paths[i]`, já com os
 * deslocamentos das outras inserções na mesma lista.
 *
 * Aviso: a cópia leva o valor declarado inteiro, como Duplicar de um controle só.
 * Aviso: o sufixo `@referencia` do nome original é mantido na cópia.
 */
export function duplicationPlan(data, paths) {
  const used = new Map(),
    names = (parentPath, list) => {
      const id = JSON.stringify(parentPath);
      if (!used.has(id))
        used.set(
          id,
          new Set(
            (Array.isArray(list)
              ? list.flatMap(entry => Object.keys(entry || {}))
              : Object.keys(list || {})
            ).map(baseName),
          ),
        );
      return used.get(id);
    },
    freeName = (original, taken) => {
      const suffix = original.includes('@') ? '@' + original.split('@').slice(1).join('@') : '',
        base = baseName(original);
      let name = base + '_copy';
      for (let i = 2; taken.has(name); i++) name = base + '_copy' + i;
      taken.add(name);
      return name + suffix;
    },
    rows = paths.map((path, order) => {
      const value = get(data, path);
      if (value === undefined) throw Error('Um dos controles selecionados não está neste arquivo.');
      if (path.length === 1) {
        const name = freeName(path[0], names([], data));
        return { order, path, copy: [name], patch: { path: [name], value: structuredClone(value) } };
      }
      const list = path.slice(0, -2),
        index = path.at(-2),
        name = freeName(path.at(-1), names(list, get(data, list)));
      return {
        order,
        path,
        list,
        index,
        name,
        patch: {
          path: [...list, index + 1],
          value: { [name]: structuredClone(value) },
          isArrayInsertion: true,
        },
      };
    });
  const ordered = [...rows].sort((a, b) => compareDescending(a.path, b.path)),
    // Cada inserção em posição menor ou igual empurra o índice da cópia, ou de um ancestral
    // dela, uma casa para a frente. Tudo em coordenadas originais.
    copies = rows.map(row => {
      if (row.copy) return row.copy;
      const copy = [...row.list, row.index + 1, row.name],
        final = [...copy];
      for (const other of rows) {
        if (other === row || !other.list || other.list.length >= copy.length) continue;
        if (!other.list.every((part, i) => part === copy[i])) continue;
        const at = other.list.length;
        if (typeof copy[at] === 'number' && other.index + 1 <= copy[at]) final[at]++;
      }
      return final;
    });
  return { patches: ordered.map(row => row.patch), copies };
}
