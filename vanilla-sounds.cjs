const fs = require('node:fs/promises'),
  path = require('node:path'),
  { promisify } = require('node:util'),
  childProcess = require('node:child_process');

// Procura o jogo uma vez por sessão, e só quando alguém pede um som: abrir o aplicativo não pode chamar
// o PowerShell. Devolve null, sem erro, quando o som não existe neste computador: sem o jogo ou sem as
// definições de som, a prévia fica em silêncio.
function createVanillaSounds({ run = promisify(childProcess.execFile) } = {}) {
  const cache = new Map();
  let installedGames;
  const gameRoots = () =>
    (installedGames ??= run(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'Get-AppxPackage Microsoft.MinecraftUWP | Select-Object -ExpandProperty InstallLocation',
      ],
      { windowsHide: true, timeout: 15000 },
    ).then(
      ({ stdout }) => stdout.trim().split(/\r?\n/).filter(Boolean),
      () => [],
    ));
  async function soundDefinitions(samples) {
    try {
      const text = await fs.readFile(path.join(samples, 'sounds', 'sound_definitions.json'), 'utf8'),
        data = JSON.parse(text);
      return data.sound_definitions || data;
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
  }
  async function decode(event, { samples, userData, script }) {
    const definitions = await soundDefinitions(samples);
    if (!definitions) return null;
    const row = definitions[event],
      sound = row?.sounds?.[0],
      resource = typeof sound === 'string' ? sound : sound?.name;
    if (!resource || !/^sounds\/[\w/.-]+$/.test(resource) || resource.includes('..'))
      throw Error('Evento vanilla sem recurso conhecido: ' + event);
    for (const game of await gameRoots()) {
      const source = path.join(game, 'data', 'resource_packs', 'vanilla', resource + '.fsb');
      try {
        await fs.access(source);
      } catch {
        continue;
      }
      const output = path.join(userData, 'vanilla-audio', path.basename(game), event + '.wav');
      await fs.mkdir(path.dirname(output), { recursive: true });
      const decoder = path.join(userData, 'vanilla-audio', 'decode-vanilla.ps1');
      await fs.writeFile(decoder, await fs.readFile(script));
      try {
        await fs.access(output);
      } catch {
        await run(
          'powershell.exe',
          [
            '-NoProfile',
            '-NonInteractive',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            decoder,
            '-GameRoot',
            game,
            '-SoundFile',
            source,
            '-Destination',
            output,
          ],
          { windowsHide: true, timeout: 20000, maxBuffer: 65536 },
        );
      }
      const data = await fs.readFile(output);
      return { name: event, source, data: 'data:audio/wav;base64,' + data.toString('base64') };
    }
    return null;
  }
  return async function vanillaSound(event, options) {
    if (typeof event !== 'string' || !/^[-\w.]{1,100}$/.test(event)) throw Error('Evento de som inválido.');
    if (cache.has(event)) return cache.get(event);
    const pending = decode(event, options);
    if (cache.size >= 16) cache.delete(cache.keys().next().value);
    cache.set(event, pending);
    try {
      const result = await pending;
      if (!result) cache.delete(event);
      return result;
    } catch (e) {
      cache.delete(event);
      throw e;
    }
  };
}
module.exports = { createVanillaSounds, vanillaSound: createVanillaSounds() };
