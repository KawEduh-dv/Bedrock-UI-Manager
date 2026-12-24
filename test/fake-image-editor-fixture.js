// Apoio dos testes do editor externo. Não é um teste.
// Compila test/fake-image-editor.cs num .exe de verdade com o csc do .NET Framework, que vem no
// Windows, e o controla pelo arquivo .cfg ao lado dele.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile),
  source = fileURLToPath(new URL('./fake-image-editor.cs', import.meta.url));
const compiler = () =>
  path.join(process.env.WINDIR || 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');

/**
 * Deixa um editor falso em `folder`, com o nome pedido, e devolve como conduzi-lo.
 *
 * Sem o compilador, o teste fica bloqueado pelo ambiente: a mensagem diz o que falta.
 */
export async function fakeEditor(folder, name = 'Editor Falso Ação.exe') {
  await fs.mkdir(folder, { recursive: true });
  const csc = compiler();
  await fs.access(csc).catch(() => {
    throw Error('Bloqueado pelo ambiente: falta o compilador do .NET Framework em ' + csc);
  });
  // Compila com um nome simples e renomeia: o nome com acento faz parte do que se testa.
  const built = path.join(folder, 'fake-image-editor.exe'),
    exe = path.join(folder, name);
  await run(csc, ['/nologo', '/target:exe', '/out:' + built, source], { windowsHide: true });
  if (built !== exe) await fs.rename(built, exe);
  // A primeira execução de um .exe novo é a mais lenta, com folga: 400 a 700 ms contra 50 ms, e mais
  // com a máquina ocupada. Ela acontece aqui, fora do tempo que os testes esperam pelo programa.
  await fs.writeFile(exe + '.cfg', '');
  await run(exe, [], { windowsHide: true }).catch(() => {});
  await fs.rm(exe + '.log', { force: true });
  const configure = ({ mode = 'atomic', image, delay = 300 }) =>
    fs.writeFile(exe + '.cfg', ['mode=' + mode, 'source=' + image, 'delay=' + delay].join('\r\n'), 'utf8');
  // Uma linha por evento, na ordem: abriu|quantos argumentos|argumentos, salvou|modo|bytes ou
  // falhou|modo|motivo.
  const events = async () => {
    const text = await fs.readFile(exe + '.log', 'utf8').catch(() => '');
    return text
      .split(/\r?\n/)
      .filter(Boolean)
      .map(line => line.replace(/^\uFEFF?\S+ /, '').split('|'));
  };
  return {
    exe,
    configure,
    events,
    launches: async () => (await events()).filter(row => row[0] === 'abriu'),
    saves: async () => (await events()).filter(row => row[0] === 'salvou'),
  };
}
