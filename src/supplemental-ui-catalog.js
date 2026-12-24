import { sampleOnlyProperties } from './samples-ui-vocabulary.js';
// Independently described vocabulary, cross-checked against the installed UI
// resources. Resource occurrence is not proof of runtime/version compatibility.
const source =
  'https://github.com/DJStompZone/MCBE-JSON-UI-Schemas/blob/398d49ba0d94e229e801b22d0e9bbf4bb83deed1/ui.schema.json';
const describedProperties = {
  looping: {
    kind: 'boolean',
    types: ['animation'],
    animTypes: ['flip_book'],
    description: 'Repetição da sequência flip_book; encontrada em play.anim_realms_stories_icon.',
    source,
    evidence: 'vanilla/ui.brarchive/play_screen.json',
  },
  wait_until_rendered_to_play: {
    kind: 'boolean',
    types: ['animation'],
    animTypes: ['flip_book'],
    description:
      'Inicialização da sequência flip_book associada à renderização; encontrada em play.anim_realms_stories_icon.',
    source,
    evidence: 'vanilla/ui.brarchive/play_screen.json',
  },
  tts_skip_children: {
    kind: 'boolean',
    description: 'Opção de leitura dos controles filhos; encontrada na navegação lateral vanilla.',
    source,
    evidence: 'vanilla/ui.brarchive/sidebar_navigation.json',
  },
};
export const supplementalProperties = Object.freeze({ ...describedProperties, ...sampleOnlyProperties });
export function supplementalAllowed(property, { type, animType, context } = {}) {
  const row = supplementalProperties[property];
  if (!row) return null;
  if (context) return false;
  if (animType) return !!row.animTypes?.includes(animType);
  return !row.types || !type || row.types.includes(type);
}
