import { propertyMetadata } from './ui-schema.js';
import { vocabularySource } from './ui-constants.js';

/**
 * Endereço online que a ajuda de uma propriedade mostra e abre.
 *
 * A ajuda exibe `propertyMetadata(nome).source` como fonte. Abrir outro endereço,
 * calculado por outra tabela, fazia a âncora exibida e a aberta divergirem.
 * Esta função devolve sempre o endereço exibido.
 *
 * Exemplos:
 *   documentationLink('size')  // 'https://wiki.bedrock.dev/json-ui/json-ui-documentation#layout'
 *   documentationLink('https://github.com/Mojang/bedrock-samples/tree/main/resource_pack/ui') // o próprio endereço
 *
 * Avisos:
 *   - Endereço completo passa como veio; quem valida o site é o processo principal (documentationTarget).
 *   - Nome que o catálogo não conhece volta como veio, para o processo principal aplicar a regra antiga.
 *   - Texto vazio abre a página geral da wiki.
 * @param {string} target nome da propriedade ou endereço completo
 * @returns {string}
 */
export function documentationLink(target = '') {
  const text = String(target ?? '');
  if (!text) return vocabularySource;
  if (/^https:\/\//i.test(text)) return text;
  return propertyMetadata(text)?.source || text;
}

/**
 * Abre a fonte online pelo aplicativo de desktop e transforma recusa ou falha em aviso.
 *
 * Exemplos:
 *   openDocumentation('text_alignment', message => toast(message));
 *   openDocumentation(entry.source, message => status.textContent = message);
 *
 * Avisos:
 *   - Na versão web não existe `window.studio.documentation`; a função não faz nada e devolve false.
 *   - Nunca lança: a falha vai para `report`, para o hover e os botões não virarem erro de página.
 * @param {string} target nome da propriedade ou endereço completo
 * @param {(message: string) => void} [report]
 * @returns {Promise<boolean>}
 */
export async function openDocumentation(target, report) {
  const open = typeof window !== 'undefined' ? window.studio?.documentation : undefined;
  if (!open) return false;
  try {
    await open(documentationLink(target));
    return true;
  } catch (error) {
    report?.(
      'Não foi possível abrir a documentação online: ' +
        String(error?.message || error).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''),
    );
    return false;
  }
}
