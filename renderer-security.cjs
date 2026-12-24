// A interface roda em um endereço próprio, não em file://. Em file://, a página lia qualquer arquivo do
// computador por fetch, XHR, <img> e <script>, por fora da lista de arquivos autorizados do processo
// principal. Aqui só existe o que está em dist, e os arquivos do usuário continuam passando pelo IPC.
const fs = require('node:fs/promises');
const path = require('node:path');
const { within } = require('./io.cjs');

const scheme = 'bedrock-ui';
const host = 'app';
const appOrigin = scheme + '://' + host;
const appEntry = appOrigin + '/index.html';
const schemePrivileges = {
  scheme,
  privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true },
};

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
};

function isAppAddress(address) {
  try {
    const url = new URL(address);
    return url.protocol === scheme + ':' && url.host === host;
  } catch {
    return false;
  }
}

// Devolve o arquivo de dist pedido pelo endereço, ou null para tudo que sairia de lá.
function rendererFile(root, address) {
  if (!isAppAddress(address)) return null;
  let relative;
  try {
    relative = decodeURIComponent(new URL(address).pathname).slice(1) || 'index.html';
  } catch {
    return null;
  }
  // O Windows trata \ como separador: um %5c passaria pelo URL e sairia de dist.
  if (relative.includes('\0') || relative.includes('\\')) return null;
  const file = path.resolve(root, relative);
  return file !== path.resolve(root) && within(root, file) ? file : null;
}

// Worker recebe a política pela resposta, não pela meta do index.html.
function contentSecurityPolicy(html) {
  return html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)?.[1] ?? "default-src 'self'";
}

function rendererHandler(root) {
  let policy;
  return async request => {
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
    const file = rendererFile(root, request.url);
    if (!file) return new Response(null, { status: 404 });
    try {
      policy ??= contentSecurityPolicy(await fs.readFile(path.join(root, 'index.html'), 'utf8'));
      return new Response(await fs.readFile(file), {
        headers: {
          'content-type': contentTypes[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
          'content-security-policy': policy,
          'x-content-type-options': 'nosniff',
        },
      });
    } catch (error) {
      if (['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) return new Response(null, { status: 404 });
      throw error;
    }
  };
}

// O que a interface usa de verdade: copiar e colar nos menus do editor. O resto, como notificação,
// localização, câmera e microfone, fica negado, e nenhum pedido de fora do aplicativo é atendido.
const usedPermissions = new Set(['clipboard-read', 'clipboard-sanitized-write']);
const permissionAllowed = (permission, origin) => usedPermissions.has(permission) && isAppAddress(origin);

function applyPermissionPolicy(session) {
  session.setPermissionRequestHandler((_contents, permission, callback, details) =>
    callback(permissionAllowed(permission, details?.requestingUrl)),
  );
  session.setPermissionCheckHandler((_contents, permission, origin) => permissionAllowed(permission, origin));
  session.setDevicePermissionHandler(() => false);
}

// Só a janela principal do aplicativo, no quadro de cima e no endereço próprio, fala com o processo
// principal. Quadro de terceiros ou página que caiu em outro endereço não recebe nada.
function isTrustedSender(event, window) {
  const frame = event.senderFrame;
  return (
    !!window &&
    !window.isDestroyed() &&
    event.sender === window.webContents &&
    !!frame &&
    frame.parent === null &&
    isAppAddress(frame.url)
  );
}

// Fica na entrada do IPC, e não em cada canal: canal novo já nasce protegido.
function guardIpc(ipc, trusted) {
  const { on, handle } = ipc;
  ipc.on = (channel, listener) =>
    on.call(ipc, channel, (event, ...args) => {
      if (trusted(event)) listener(event, ...args);
    });
  ipc.handle = (channel, listener) =>
    handle.call(ipc, channel, (event, ...args) => {
      if (!trusted(event)) throw Error('Pedido recusado: ele não veio da janela do aplicativo.');
      return listener(event, ...args);
    });
}

module.exports = {
  appEntry,
  appOrigin,
  applyPermissionPolicy,
  contentSecurityPolicy,
  guardIpc,
  isAppAddress,
  isTrustedSender,
  permissionAllowed,
  rendererFile,
  rendererHandler,
  scheme,
  schemePrivileges,
};
