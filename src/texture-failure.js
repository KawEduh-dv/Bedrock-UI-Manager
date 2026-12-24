// EBUSY, EPERM and EACCES on a file that exists mean "not now". Only ENOENT means it is gone.
const transientReadErrors = new Set(['EBUSY', 'EPERM', 'EACCES', 'EMFILE', 'ENFILE']);
// IPC keeps only the message of an error. The main process writes a sentence for the person and
// sends the code apart, and a raw Node message starts with the code.
export const readErrorCode = error =>
  error?.code ??
  globalThis.window?.studio?.failureCode?.(String(error?.message)) ??
  /^[A-Z]{3,}(?=[:\s])/.exec(String(error?.message))?.[0];
export const transientRead = error => transientReadErrors.has(readErrorCode(error));
// What the image decoder of the browser says, and the name an <img> error stands for.
export const undecodedImage = { name: 'EncodingError' };
const notDecoded =
  'Esta imagem não abre: o arquivo está corrompido ou não é uma imagem. Tente salvar de novo em PNG.';
// Waits for an image to decode, with an error that can go straight to the screen.
export const decodeImage = image =>
  image.decode().catch(() => {
    throw Object.assign(Error(notDecoded), { friendly: true });
  });
/**
 * What goes on the screen when an operation fails. A Node error keeps its code in the first word
 * of a sentence that was not written for people, so those become plain words. Anything else was
 * written by the app and stays as it is.
 *
 * Example: the message of any action.
 *   toast(readableError(Error('ENOENT: no such file or directory, open a.json')));
 *
 * Example: a text of the app is not touched.
 *   readableError(Error('Selecione um controle primeiro.')); // 'Selecione um controle primeiro.'
 *
 * Warning: the file is not named here, because the error text is not reliable for that. When the
 * file is known, say it: for an image, use imageFailure.
 */
export function readableError(error) {
  const code = readErrorCode(error);
  if (code === 'ENOENT')
    return 'Arquivo não encontrado no disco. Ele pode ter sido movido ou apagado. Use Recarregar recursos.';
  if (code === 'EEXIST') return 'Já existe um arquivo neste caminho. Escolha outro nome.';
  if (transientRead(error))
    return 'O arquivo está em uso por outro programa ou sem permissão. Feche esse programa e tente de novo.';
  if (error?.name === 'EncodingError') return notDecoded;
  return String(error?.message ?? error);
}
/**
 * Says in plain words why an image did not open and what to do about it. Anything shown to the
 * person goes through here, because the original error is a code or a sentence in English.
 *
 * Example: a read of a file that is not there.
 *   imageFailure(Error('ENOENT: no such file'), { name: 'textures/ui/logo', file: 'C:/pack/logo.png' });
 *
 * Example: an <img> that fired `error`, which carries no error object.
 *   imageFailure(undecodedImage, { name: row.relative, file: row.path });
 *
 * Warning: a message with `friendly: true` is already written for the screen and comes back as it
 * is, and an error this function does not know gives a generic sentence, not the original text.
 */
export function imageFailure(error, { name, file }) {
  const message = String(error?.message ?? error ?? '');
  if (error?.friendly) return message;
  if (readErrorCode(error) === 'ENOENT')
    return (
      'Arquivo não encontrado no disco: ' +
      file +
      '. Confira se ele foi movido ou renomeado e use Recarregar recursos.'
    );
  if (transientRead(error))
    return (
      'O arquivo da imagem ' +
      name +
      ' está em uso por outro programa ou sem permissão de leitura. Feche esse programa e use Recarregar recursos.'
    );
  if (/maior que 32/.test(message))
    return (
      'A imagem ' +
      name +
      ' passa do limite de 32 MB da prévia. Reduza o arquivo em um editor de imagens: ' +
      file +
      '.'
    );
  if (/Tipo TGA não suportado/.test(message))
    return (
      'A imagem ' +
      name +
      ' não abre: o TGA está corrompido ou usa um formato que a prévia não lê. Abra ' +
      file +
      ' em um editor de imagens e salve de novo como TGA de 24 ou 32 bits ou como PNG.'
    );
  if (error?.name === 'EncodingError' || /cannot be decoded|TGA/.test(message))
    return (
      'A imagem ' +
      name +
      ' não abre: o arquivo está corrompido ou não é uma imagem. Abra ' +
      file +
      ' em um editor de imagens e salve de novo em PNG ou TGA.'
    );
  return 'A imagem ' + name + ' não abriu. Confira o arquivo ' + file + ' e use Recarregar recursos.';
}
