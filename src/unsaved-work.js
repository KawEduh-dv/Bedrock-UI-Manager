// Única resposta para "o que se perde se a janela fechar agora?". O aviso ao
// fechar, Salvar todos, Salvar e fechar, a recuperação e os indicadores de
// alteração leem daqui, para nunca discordarem entre si.
const appTitle = 'Bedrock UI Manager';

// Exercício da Central de Aprendizado é descartável: não entra em nenhuma proteção.
export const documentUnsaved = document => !!document?.dirty && !document.training;

export function unsavedWork({
  documents = [],
  languages = [],
  textures = [],
  nudge = false,
  inspector = false,
  animation = false,
} = {}) {
  const work = {
    documents: documents.filter(documentUnsaved),
    languages: languages.filter(language => language.dirty),
    textures: [...textures],
    nudge: !!nudge,
    inspector: !!inspector,
    // Configuração de spritesheet que o modo Animação ainda não pôde gravar no JSON (ANIM-37).
    animation: !!animation,
  };
  work.any =
    work.documents.length > 0 ||
    work.languages.length > 0 ||
    work.textures.length > 0 ||
    work.nudge ||
    work.inspector ||
    work.animation;
  return work;
}

// Um projeto de formulário só reabre inteiro: um arquivo alterado leva os demais junto.
export function recoveryDocuments(work, documents) {
  const bundles = new Set(work.documents.map(document => document.formBundle).filter(Boolean));
  return documents.filter(
    document => work.documents.includes(document) || (!document.training && bundles.has(document.formBundle)),
  );
}

const names = rows => rows.join(', ');

// Texto da caixa de fechar: diz o que está em jogo e o que fazer.
export function unsavedSummary(work, translate = text => text) {
  const lines = [];
  if (work.documents.length)
    lines.push(translate('Arquivos') + ': ' + names(work.documents.map(document => document.name)));
  if (work.languages.length)
    lines.push(translate('Traduções') + ': ' + names(work.languages.map(language => language.name)));
  if (work.textures.length)
    lines.push(translate('Texturas') + ': ' + names(work.textures.map(draft => draft.model.name)));
  if (work.inspector) lines.push(translate('Inspector: há um valor digitado que ainda não foi aplicado.'));
  if (work.nudge) lines.push(translate('Ajuste de posição por setas em andamento.'));
  if (work.animation)
    lines.push(translate('Animação: há configuração de spritesheet que ainda não foi aplicada ao JSON.'));
  return lines.join('\n');
}

export function unsavedTitle(work, active) {
  if (!work.any) return appTitle;
  const name =
    (active && work.documents.includes(active) ? active.name : null) ??
    work.documents[0]?.name ??
    work.languages[0]?.name ??
    work.textures[0]?.model.name ??
    active?.name;
  return name ? '● ' + name + ' — ' + appTitle : '● ' + appTitle;
}

// Devolve a função chamada de forma síncrona a cada mudança. Só repassa o que
// mudou: o processo principal e as abas não são tocados a cada tecla.
export function unsavedWorkSync({ read, active, publish, tabs, title }) {
  let published, marked, shown;
  return () => {
    const work = read();
    if (work.any !== published) publish((published = work.any));
    if (
      !marked ||
      marked.length !== work.documents.length ||
      marked.some((document, index) => document !== work.documents[index])
    ) {
      marked = work.documents;
      tabs();
    }
    const text = unsavedTitle(work, active());
    if (text !== shown) title((shown = text));
    return work;
  };
}
