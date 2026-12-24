// DADOS-22: aviso rápido some sozinho; falha fica até ser resolvida ou fechada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ToastArea, failureLine, failureText, isBug, plainFailure } from '../src/toast-area.js';

class FakeNode {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.classes = new Set();
    this.attributes = {};
    this.text = '';
    this.classList = {
      add: (...names) => names.forEach(name => this.classes.add(name)),
      remove: (...names) => names.forEach(name => this.classes.delete(name)),
      toggle: (name, on) => (on ? this.classes.add(name) : this.classes.delete(name)),
      contains: name => this.classes.has(name),
    };
  }
  set textContent(value) {
    this.text = value;
    this.children = [];
  }
  get textContent() {
    return this.text + this.children.map(child => child.textContent).join('');
  }
  setAttribute(name, value) {
    this.attributes[name] = value;
  }
  append(...nodes) {
    this.children.push(...nodes);
  }
}
globalThis.document = { createElement: tag => new FakeNode(tag) };
const buttons = element => element.children.flatMap(row => row.children);
const area = options => {
  const element = new FakeNode('div');
  return { element, toasts: new ToastArea(element, { delay: 20, ...options }) };
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

test('aviso rápido aparece e some sozinho', async () => {
  const { element, toasts } = area();
  toasts.note('Salvo');
  assert.equal(element.textContent, 'Salvo');
  assert(element.classList.contains('visible'));
  assert.equal(element.attributes.role, 'status');
  await wait(50);
  assert(!element.classList.contains('visible'));
});

test('falha fica depois do tempo do aviso rápido e tem Fechar', async () => {
  const { element, toasts } = area();
  toasts.hold({ message: 'Não salvo' });
  assert(element.classList.contains('lasting'));
  assert.equal(element.attributes.role, 'alert');
  await wait(50);
  assert(element.classList.contains('visible'));
  assert.deepEqual(
    buttons(element).map(button => button.textContent),
    ['Fechar'],
  );
  buttons(element)[0].onclick();
  assert(!element.classList.contains('visible'));
  assert(!element.classList.contains('lasting'));
});

test('aviso rápido passa por cima da falha e a falha volta', async () => {
  const { element, toasts } = area();
  toasts.hold({ message: 'Não salvo' });
  toasts.note('Recursos indexados');
  assert.equal(element.textContent, 'Recursos indexados');
  assert(!element.classList.contains('lasting'));
  await wait(50);
  assert.match(element.textContent, /^Não salvo/);
  assert(element.classList.contains('lasting'));
});

test('resolver a falha enquanto passa um aviso deixa o aviso terminar', async () => {
  const { element, toasts } = area();
  const file = {};
  toasts.hold({ key: file, message: 'Não salvo' });
  toasts.note('Salvo em a.json');
  toasts.release(file);
  assert.equal(element.textContent, 'Salvo em a.json');
  assert(element.classList.contains('visible'));
  await wait(50);
  assert(!element.classList.contains('visible'));
});

test('falhas de arquivos diferentes esperam na fila; a mesma falha não acumula', () => {
  const { element, toasts } = area();
  const a = {},
    b = {};
  toasts.hold({ key: a, message: 'Não salvo a' });
  toasts.hold({ key: b, message: 'Não salvo b' });
  toasts.hold({ key: b, message: 'Não salvo b de novo' });
  assert.match(element.textContent, /^Não salvo b de novo/);
  buttons(element).at(-1).onclick();
  assert.match(element.textContent, /^Não salvo a/);
  toasts.release(a);
  assert(!element.classList.contains('visible'));
});

test('falha sem arquivo toma o lugar da anterior sem arquivo, sem levar a do arquivo', () => {
  const { element, toasts } = area();
  const file = {};
  toasts.hold({ key: file, message: 'Não salvo' });
  toasts.hold({ message: 'Não importado' });
  toasts.hold({ message: 'Não exportado' });
  assert.equal(toasts.failures.length, 2);
  buttons(element).at(-1).onclick();
  assert.match(element.textContent, /^Não salvo/);
});

test('soltar a falha de outro arquivo não mexe no que está na tela', () => {
  const { element, toasts } = area();
  toasts.hold({ key: 'a', message: 'Não salvo' });
  toasts.release('b');
  assert.match(element.textContent, /^Não salvo/);
  assert(element.classList.contains('lasting'));
});

test('ações do aviso passam pela proteção do chamador', async () => {
  const seen = [];
  const { element, toasts } = area({
    guard: action => () => {
      seen.push('protegido');
      return action();
    },
  });
  toasts.hold({ message: 'Não salvo', actions: [{ label: 'Tentar de novo', run: () => seen.push('rodou') }] });
  buttons(element)[0].onclick();
  assert.deepEqual(seen, ['protegido', 'rodou']);
});

test('o que escapou do código não mostra o texto técnico', () => {
  assert.equal(plainFailure(Error('Selecione um controle.')), 'Selecione um controle.');
  const plain = reason => 'Não concluído: ' + reason;
  assert.equal(plainFailure(RangeError('Maximum call stack size exceeded')), plain(failureText.nested));
  assert.equal(
    plainFailure(new SyntaxError('Unexpected token } in JSON at position 3')),
    plain(failureText.notJson),
  );
  assert.equal(plainFailure(new SyntaxError('Invalid regular expression')), plain(failureText.unexpected));
  assert.equal(plainFailure(TypeError('x is not a function')), plain(failureText.unexpected));
  assert.equal(plainFailure('texto solto'), plain(failureText.unexpected));
  assert.equal(
    plainFailure(RangeError('Maximum call stack size exceeded'), {
      lead: 'Não foi possível abrir',
      file: 'fundo.json',
    }),
    'Não foi possível abrir: ' + failureText.nested + ' · fundo.json',
  );
  assert.equal(isBug(TypeError('x')), true);
  assert.equal(isBug(Error('x')), false);
});

test('cancelamento não é falha', () => {
  const cancel = new DOMException('Preparação cancelada', 'AbortError');
  assert.equal(isBug(cancel), false);
  assert.equal(plainFailure(cancel), 'Preparação cancelada');
});

// UX-13: linha de status de uma falha não mostra o texto do código, só a frase.
test('linha de status de falha: frase do app passa, erro do código vira frase simples', () => {
  assert.equal(failureLine('Autosave · a.json', Error('Disco cheio.')), 'Autosave · a.json: Disco cheio.');
  const line = failureLine('Histórico local não salvo', new TypeError("Cannot read properties of undefined (reading 'x')"));
  assert.equal(line, 'Histórico local não salvo: ' + failureText.unexpected);
  assert.doesNotMatch(line, /Cannot read/);
});
