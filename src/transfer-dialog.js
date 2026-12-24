import { pasteControls } from './control-transfer.js';
import { withCopyConsent } from './local-property.js';
export function transferDialog(host, payload) {
  if (!payload?.entries?.length) throw Error('Copie controles primeiro.');
  const dialog = document.createElement('dialog');
  dialog.className = 'studio-tool transfer-dialog';
  dialog.setAttribute('aria-label', 'Colar controles');
  const title = document.createElement('h2'),
    hint = document.createElement('p'),
    mode = document.createElement('select'),
    geometry = document.createElement('select'),
    report = document.createElement('pre'),
    error = document.createElement('p');
  title.textContent = 'Colar ' + payload.entries.length + ' controle(s)';
  hint.textContent =
    'As definições personalizadas podem ser incluídas no arquivo de destino. Referências vanilla continuam externas. Recursos com o mesmo caminho e conteúdo diferente são preservados e apontados como conflito.';
  mode.setAttribute('aria-label', 'Dependências da colagem');
  mode.append(
    new Option('Incluir definições personalizadas', 'include'),
    new Option('Manter referências externas', 'link'),
  );
  geometry.setAttribute('aria-label', 'Geometria da colagem');
  geometry.append(
    new Option('Preservar aparência neste viewport', 'visual'),
    new Option('Preservar expressões declaradas', 'declared'),
  );
  const resources = document.createElement('input');
  resources.type = 'checkbox';
  resources.checked = true;
  const resourceLabel = document.createElement('label');
  resourceLabel.append(resources, ' Copiar recursos personalizados ausentes para o pack de destino');
  const button = (text, run) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = async () => {
      try {
        await run();
      } catch (e) {
        error.textContent = e.message;
      }
    };
    return b;
  };
  let result, prepared;
  const refresh = () => {
    try {
      prepared = host.prepare();
      const paste = () =>
        pasteControls(prepared.document, prepared.parent, payload, host.registry, {
          mode: mode.value,
          geometry: geometry.value,
        });
      // Este diálogo já é a confirmação: quando colar exige copiar a lista herdada, ele diz isso.
      let copied = false;
      try {
        result = paste();
      } catch (e) {
        if (e.code !== 'copy-consent') throw e;
        result = withCopyConsent(paste);
        copied = true;
      }
      report.textContent = JSON.stringify(
        {
          definiçõesIncluídas: result.dependencies,
          texturas: result.resources,
          dadosExternos: result.runtime,
          referênciasDinâmicas: result.dynamic,
          geometria:
            geometry.value === 'visual'
              ? 'Tamanho e posição de teste convertidos em pixels locais; regras responsivas podem ser reconfiguradas.'
              : 'Expressões originais; o novo pai pode alterar a aparência.',
          ...(copied && {
            cópiaDaHerança:
              'O destino herda a lista de filhos e o formato não tem como gravar só a colagem aqui. A lista inteira será copiada para este arquivo e deixa de acompanhar a origem.',
          }),
          ...(result.keptGeometry.length && {
            geometriaDinâmicaMantida: result.keptGeometry,
            aviso:
              'Estes controles usam valor dinâmico e seguem como foram escritos; o novo pai pode alterar a aparência deles.',
          }),
        },
        null,
        2,
      );
      error.textContent = '';
    } catch (e) {
      result = null;
      error.textContent = e.message;
    }
  };
  mode.onchange = geometry.onchange = refresh;
  dialog.append(
    title,
    hint,
    mode,
    geometry,
    resourceLabel,
    report,
    error,
    button('Colar controles', async () => {
      refresh();
      if (!result) throw Error(error.textContent);
      await host.commit(prepared, result, { resources: resources.checked, payload });
      dialog.close();
      dialog.remove();
    }),
    button('Cancelar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  refresh();
  dialog.showModal();
  return dialog;
}
