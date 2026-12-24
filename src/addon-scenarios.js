// Preview examples based on the local packs' UI/behavior payload formats. Never executes addon scripts.
export const towerPayload =
  'an:001' +
  'hp:100' +
  'ar:50~' +
  'fl:64~' +
  'hp:000' +
  ['a1:000', 'a2:000', 'a3:000', 'a4:000'].join('') +
  'es:00125' +
  'vd:004' +
  '00000000000000000000' +
  'ds:000' +
  'hp:100' +
  'tt:010wv:001wm:003cl:001cs:000hc:020hm:020mi:001ri:001';
export function towerArtifactExample(documents) {
  const definitions = documents.find(d => d.namespace === 'echo_artifacts');
  if (!definitions) return null;
  const codes = [
    ...new Set(
      Object.values(definitions)
        .map(v => v?.$artifact_texture)
        .filter(v => typeof v === 'string')
        .map(v => v.match(/^textures\/artifact_codes\/(\d{4})$/)?.[1])
        .filter(v => v && v !== '0000'),
    ),
  ]
    .sort()
    .slice(0, 5);
  if (!codes.length) return null;
  while (codes.length < 5) codes.push('0000');
  return towerPayload.slice(0, 68) + codes.join('') + towerPayload.slice(88);
}
export function addonScenarios(documents) {
  const list = [];
  if (documents.some(d => d.namespace === 'crafting'))
    for (const [name, table] of [
      ['Inventário · sobrevivência', false],
      ['Crafting Table · grade 3×3', true],
    ])
      list.push({
        name: name + ' (simulação)',
        file: 'ui/inventory_screen.json',
        width: 480,
        height: 270,
        resetVisibility: true,
        values: {
          '#is_survival_layout': true,
          '#is_creative_layout': false,
          '#is_recipe_book_layout': false,
          '#needs_crafting_table': table,
        },
      });
  if (documents.some(d => d.namespace === 'main_pokedex'))
    list.push({
      name: 'Pokémon · menu principal (dados de exemplo)',
      file: 'ui/server_form.json',
      width: 960,
      height: 540,
      values: {
        '#title_text': 'pkdxcsssssPokedexnnnnnn',
        '#form_text': 'Jogador de teste',
        '#form_button_contents': 4,
        '#form_buttons': [
          {
            '#form_button_text': 'namespace.button.text.team',
            '#form_button_texture': 'textures/namespace/ui/poke/pokeball/c',
          },
          {
            '#form_button_text': 'namespace.button.text.pokedex',
            '#form_button_texture': 'textures/namespace/items/global/pokedex',
          },
          { '#form_button_text': 'namespace.button.text.pk_pc', '#form_button_texture': '' },
          {
            '#form_button_text': 'namespace.button.text.close',
            '#form_button_texture': 'textures/namespace/ui/poke/close',
          },
        ],
      },
    });
  if (documents.some(d => d.namespace === 'lateral_pokedex')) {
    const rows = [
      ['0001', 'Bulbasaur', 'leaf', 'posn'],
      ['0004', 'Charmander', 'fire', 'none'],
      ['0007', 'Squirtle', 'watr', 'none'],
    ].map(([dex, name, a, b]) => ({
      '#form_button_text': '~' + dex + name.padEnd(20, '~') + 'm' + a + b + 'pkbl' + '010' + '025/030~83none',
      '#form_button_texture': 'textures/namespace/icons/pokedex/~' + dex,
    }));
    while (rows.length < 6)
      rows.push({
        '#form_button_text':
          '~0000' + ('slot' + (rows.length + 1)).padEnd(20, '~') + 'nnonenonenone000000/000~~~none',
        '#form_button_texture': '',
      });
    rows.push({
      '#form_button_text': 'namespace.button.text.back',
      '#form_button_texture': 'textures/namespace/ui/poke/close',
    });
    list.push({
      name: 'Pokémon · equipe (dados de exemplo)',
      file: 'ui/server_form.json',
      width: 960,
      height: 540,
      values: {
        '#title_text': 'tmmgTeam Manager',
        '#form_text': 'Equipe simulada',
        '#form_button_contents': 7,
        '#form_buttons': rows,
      },
    });
  }
  if (documents.some(d => d.namespace === 'hud' && d.eternity_hud)) {
    list.push({
      name: 'Torre · HUD (dados de exemplo)',
      file: 'ui/hud_screen.json',
      width: 480,
      height: 270,
      values: { '#hud_title_text_string': towerPayload },
    });
    const artifacts = towerArtifactExample(documents);
    if (artifacts)
      list.push({
        name: 'Torre · artefatos equipados (dados de exemplo)',
        file: 'ui/hud_screen.json',
        width: 480,
        height: 270,
        values: { '#hud_title_text_string': artifacts },
      });
  }
  return list;
}
