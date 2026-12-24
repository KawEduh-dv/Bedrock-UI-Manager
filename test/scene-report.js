import {requireVanillaBase} from './environment.js';
const vanillaRoot=await requireVanillaBase();
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { parseUI, Registry, chooseRoot } from '../src/model.js';
import { layout } from '../src/layout.js';
import { parseLang } from '../src/resources.js';
import { createRequire } from 'node:module';
const { scan } = createRequire(import.meta.url)('../io.cjs');
const root = vanillaRoot;
const documents = [];
for (const file of await scan(path.join(root, 'ui'))) {
  const parsed = parseUI(await fs.readFile(file.path, 'utf8'));
  if (!parsed.issues.length) documents.push(parsed.data);
}
const globals = parseUI(await fs.readFile(path.join(root, 'ui/_global_variables.json'), 'utf8')).data;
const lang = parseLang(await fs.readFile(path.join(root, 'texts/pt_BR.lang'), 'utf8'));
const registry = new Registry(); registry.set(documents);
console.log('Loaded', documents.length, 'documents');
for (const namespace of ['cartography', 'hud', 'play', 'crafting']) {
  const data = documents.find(d => d.namespace === namespace);
  const name = chooseRoot(data, { cartography: 'cartography_screen.json', hud: 'hud_screen.json', play: 'play_screen.json', crafting: 'inventory_screen.json' }[namespace], registry);
  const start = performance.now();
  const scene = layout(data, name, registry, 480, 270, globals, { translate: key => lang[key] || key });
  console.log(namespace, name, Math.round(performance.now() - start) + 'ms', scene.items.length + ' nodes', scene.items.filter(n => ['image', 'label'].includes(n.value.type) && n.x >= 0 && n.y >= 0 && n.x < 480 && n.y < 270 && n.w > 0 && n.h > 0 && n.alpha > 0).length + ' visible graphics');
  console.log('Warnings:', scene.warnings.slice(0, 30));
  if (namespace === 'hud') console.log('HUDCUSTOM', scene.items.filter(n => n.value.type === 'custom').map(n => [n.value.renderer,n.x,n.y,n.alpha,n.vars['#health']])); if (namespace === 'chest') console.log('Textures', [...new Set(scene.items.filter(n => n.value.type === 'image').map(n => n.value.texture))]);
  console.log('Graphics:', scene.items.filter(n => n.value.type === 'image' || n.value.type === 'custom').slice(0, 15).map(n => [n.name, n.value.texture || n.value.renderer, n.x, n.y, n.w, n.h]));
}
