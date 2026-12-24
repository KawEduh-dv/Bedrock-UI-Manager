import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';

const folder = process.argv[2];
if (!folder) throw Error('Informe uma nova pasta para o Behavior Pack de teste.');
const module = { exports: {} };
vm.runInNewContext(await fs.readFile(new URL('../rust-app/form-capture.js', import.meta.url), 'utf8'), { module });
const root = path.resolve(folder);
await fs.mkdir(root);
await fs.mkdir(path.join(root, 'scripts'));
await fs.writeFile(path.join(root, 'manifest.json'), JSON.stringify({
  format_version: 2,
  header: {
    name: 'BUI Lab - Form Capture',
    description: 'Disposable fixture. Use /scriptevent builab:form action, modal or message.',
    uuid: 'e8a7cd9a-8481-46c3-bd2a-bf0a942c5627',
    version: [1, 0, 0],
    min_engine_version: [1, 21, 100],
  },
  modules: [{
    type: 'script', language: 'javascript', entry: 'scripts/main.js',
    uuid: 'bfa5f829-270d-4d32-a260-ada241ebfec4', version: [1, 0, 0],
  }],
  dependencies: [
    { module_name: '@minecraft/server', version: '2.0.0' },
    { module_name: '@minecraft/server-ui', version: '2.0.0' },
  ],
}, null, 2));
await fs.writeFile(path.join(root, 'scripts/form-capture.js'), 'export ' + module.exports.traceBedrockForm.toString());
await fs.writeFile(path.join(root, 'scripts/main.js'), `import { system } from '@minecraft/server';
import { ActionFormData, ModalFormData, MessageFormData } from '@minecraft/server-ui';
import { traceBedrockForm } from './form-capture.js';

const source = 'scripts/main.js';
system.afterEvents.scriptEventReceive.subscribe(event => {
  const player = event.sourceEntity;
  if (event.id !== 'builab:form' || player?.typeId !== 'minecraft:player') return;
  system.runTimeout(() => {
    let form;
    if (event.message === 'modal') {
      form = traceBedrockForm(new ModalFormData(), 'modal', source)
        .title('BUI Lab · Modal')
        .textField('Nome', 'Digite aqui', { defaultValue: 'Alex' })
        .toggle('Ativar teste', { defaultValue: true })
        .slider('Volume', 0, 10, { defaultValue: 5, valueStep: 1 })
        .dropdown('Cor', ['Verde', 'Azul'], { defaultValueIndex: 1 });
    } else if (event.message === 'message') {
      form = traceBedrockForm(new MessageFormData(), 'message', source)
        .title('BUI Lab · Mensagem').body('Duas respostas').button1('Voltar').button2('OK');
    } else {
      form = traceBedrockForm(new ActionFormData(), 'action', source)
        .title({ rawtext: [{ text: '§aBUI Lab · Ações' }] })
        .body('Linha um\\nLinha dois · Pokémon')
        .button('Inventário', 'textures/items/book_normal').button('Sair');
    }
    form.show(player).catch(error => console.warn('[BUI LAB] ' + error));
  }, 12);
});
console.warn('[BUI LAB] Form capture probe ready');
`);
console.log(root);
