import { spawn } from 'node:child_process';

// Keeps a file open in another process, the way another program would. `share` is the
// .NET FileShare value: None refuses reads too; Read lets them through but the file
// still cannot be replaced.
export function holdFile(file, share = 'None') {
  const child = spawn(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `$f=[IO.File]::Open($env:HOLD_FILE,'Open','ReadWrite','${share}');'held';[void][Console]::In.ReadLine();$f.Close()`,
    ],
    { env: { ...process.env, HOLD_FILE: file }, stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true },
  );
  const closed = new Promise(resolve => child.once('exit', resolve));
  const release = () => {
    child.stdin.end();
    return closed;
  };
  return new Promise((resolve, reject) => {
    child.stdout.once('data', () => resolve({ release }));
    child.once('error', reject);
    closed.then(code => reject(Error('O arquivo não ficou preso: saída ' + code)));
  });
}
