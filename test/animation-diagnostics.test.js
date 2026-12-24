import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { animationDefinitionIssues } from '../src/animation-diagnostics.js';
import { diagnoseDocument } from '../src/diagnostic-engine.js';
import { Document, Registry, parseUI } from '../src/model.js';
import { vanillaBase } from './environment.js';

const vanillaRoot = await vanillaBase();
const samplesRoot = vanillaRoot ? path.join(vanillaRoot, 'ui') : '';
const skip = fs.existsSync(samplesRoot)
  ? false
  : 'bloqueado pelo ambiente: defina STUDIO_SAMPLES com a pasta bedrock-samples';

const auditText = JSON.stringify(
  {
    namespace: 'x',
    ruim_easing: { anim_type: 'alpha', easing: 'ease_in_out', duration: 1, from: 0, to: 1 },
    ruim_tipo: { anim_type: 'scale', duration: 1, from: 0, to: 1 },
    ruim_next: { anim_type: 'alpha', duration: 1, from: 0, to: 1, next: '@x.nao_existe' },
    ruim_alpha: { anim_type: 'alpha', duration: 1, from: 0, to: 7 },
    ruim_flip: { anim_type: 'flip_book', initial_uv: [0, 0], frame_count: 4, frame_step: [16, 0], fps: 8 },
    bom: { anim_type: 'alpha', easing: 'in_out_quad', duration: 1, from: 0, to: 1, next: '@x.ruim_alpha' },
    main: { type: 'panel', controls: [{ r1: { type: 'image', alpha: '@x.ruim_easing' } }] },
  },
  null,
  1,
);

test('ANIM-15: o painel de diagnóstico mostra um aviso por campo inválido da definição', () => {
  const document = new Document({ name: 'a.json', text: auditText }),
    registry = new Registry();
  registry.set([document.data]);
  const found = diagnoseDocument(document, registry, null)
    .filter(issue => issue.code?.startsWith('animation.') && issue.code !== 'animation.events.same-trigger')
    .map(issue => issue.path.join('/') + ' ' + issue.severity);
  assert.deepEqual(found.sort(), [
    'ruim_alpha/to warning',
    'ruim_easing/easing warning',
    'ruim_flip/frame_step warning',
    'ruim_next/next warning',
    'ruim_tipo/anim_type warning',
  ]);
});

test('ANIM-15: valores com variável não geram aviso', () => {
  assert.deepEqual(
    animationDefinitionIssues({ anim_type: '$t', easing: '$e', from: '$a', to: 7, frame_step: '$s' }),
    [],
  );
  assert.deepEqual(
    animationDefinitionIssues({ anim_type: 'color', from: [1, '$g', 0], to: [0, 0, 0, 1] }),
    [],
  );
  assert.equal(animationDefinitionIssues({ anim_type: 'color', from: [2, 0, 0], to: [0, 0] }).length, 2);
});

test('ANIM-15: as definições de animação dos samples oficiais não geram aviso', { skip }, () => {
  const files = fs.readdirSync(samplesRoot).filter(name => name.endsWith('.json')),
    datas = files.map(name => parseUI(fs.readFileSync(path.join(samplesRoot, name), 'utf8')).data).filter(Boolean),
    registry = new Registry();
  registry.set(datas);
  let checked = 0;
  const issues = [];
  for (const data of datas)
    for (const [key, value] of Object.entries(data)) {
      if (!value || typeof value !== 'object' || value.anim_type === undefined) continue;
      checked++;
      for (const issue of animationDefinitionIssues(value, { resolveNext: ref => registry.lookup(ref, data) }))
        issues.push(data.namespace + '.' + key + ': ' + issue.message);
    }
  assert.ok(checked > 100, 'poucas definições encontradas: ' + checked);
  // A única exceção é uma referência quebrada de verdade nos próprios samples: crafting_pocket não define
  // tab_offset_anim (ela fica em common_tabs). O aviso é correto e fica registrado aqui.
  assert.deepEqual(issues, [
    'common_tabs.tab_wait_anim: A próxima animação não foi encontrada: @crafting_pocket.tab_offset_anim.',
  ]);
});

test('ANIM-15: a confirmação da exportação lista os avisos das definições de animação', async () => {
  const { folderExportPlan } = await import('../src/folder-export-plan.js');
  const document = new Document({ name: 'a.json', text: auditText }),
    registry = new Registry(),
    resources = {
      project: undefined,
      sources: new Map(),
      files: [],
      globals: {},
      documentSources: new WeakMap(),
      texturePath: () => null,
    };
  registry.set([document.data]);
  const plan = await folderExportPlan(document, registry, resources, [document]),
    animation = plan.warnings.filter(row => row.startsWith('Animação '));
  assert.deepEqual(animation.sort(), [
    'Animação x.ruim_alpha: alpha vai de 0 a 1, mas to vale 7.',
    'Animação x.ruim_easing: Easing desconhecido: ease_in_out. A prévia usa linear no lugar.',
    'Animação x.ruim_flip: frame_step precisa ser um número, como nos samples; o valor atual é [16,0].',
    'Animação x.ruim_tipo: Tipo de animação desconhecido: scale.',
  ]);
  // A referência quebrada em next continua com o aviso que a exportação já dava.
  assert.ok(plan.warnings.includes('Definição não resolvida: x.nao_existe'), plan.warnings.join('\n'));
});
