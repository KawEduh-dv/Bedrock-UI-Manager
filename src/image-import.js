const supportedImage = /\.(?:png|jpe?g|webp|bmp)$/i;
const maxBytes = 16 * 1024 * 1024;
const maxPixels = 1024 * 1024;

export async function importImageDraft(editor, PixelDocument, file, target) {
  if (!supportedImage.test(file.name)) throw Error('Escolha uma imagem PNG, JPEG, WebP ou BMP.');
  if (file.size > maxBytes) throw Error('A imagem excede 16 MiB.');
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error('Não foi possível ler a imagem.'));
    reader.readAsDataURL(file);
  });
  let canvas;
  try {
    const image = new Image();
    image.src = data;
    await image.decode().catch(() => {
      throw Error('A imagem está corrompida ou usa um formato não suportado.');
    });
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height || width * height > maxPixels || width > 4096 || height > 4096)
      throw Error('A imagem excede o limite do editor de 1 milhão de pixels e 4096 px por lado.');

    editor.finishGesture();
    for (const [key, draft] of editor.drafts) {
      if (!draft.model.dirty && key !== editor.currentKey) editor.drafts.delete(key);
    }
    if (editor.drafts.size >= 3) throw Error('Salve ou feche um rascunho antes de abrir outra textura.');
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const name = file.name.replace(supportedImage, '').trim() || 'Imagem importada';
    const model = new PixelDocument(width, height, {
      name,
      pixels: context.getImageData(0, 0, width, height).data,
    });
    model.savedRevision = -1;
    const key = 'new:' + crypto.randomUUID();
    const draft = { key, model, reference: '', metadata: {}, apply: target?.apply, project: target?.project };
    editor.drafts.set(key, draft);
    document.querySelector('dialog.texture-browser[open]')?.close();
    document.getElementById('resource-dialog')?.close();
    const result = editor.show(draft);
    editor.host.changed?.();
    return result;
  } finally {
    if (canvas) canvas.width = canvas.height = 0;
  }
}

export function installImageImport(editor, PixelDocument) {
  if (!editor || editor.localImageImport) return;
  const report = message => {
    if (editor.dialog?.open && editor.status?.isConnected) editor.message(message);
    else {
      const status =
        document.querySelector('#resource-dialog[open] #resource-status') ??
        document.getElementById('status');
      if (status) status.textContent = message;
    }
  };
  const activeTarget = () => (editor.dialog?.open ? editor.entry : null);
  const importFile = async (file, target) => {
    try {
      if (file) await importImageDraft(editor, PixelDocument, file, target);
    } catch (error) {
      report(error.message);
    }
  };
  const input = document.createElement('input');
  input.type = 'file';
  input.hidden = true;
  input.accept = '.png,.jpg,.jpeg,.webp,.bmp';
  let pickerTarget;
  input.addEventListener('change', () => {
    const target = pickerTarget;
    pickerTarget = undefined;
    void importFile(input.files[0], target);
  });
  input.addEventListener('cancel', () => {
    pickerTarget = undefined;
  });
  document.body.append(input);
  const pick = (target = activeTarget()) => {
    pickerTarget = target;
    input.value = '';
    input.click();
  };
  editor.localImageImport = pick;
  const existingImport = document.getElementById('import-image');
  if (existingImport) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Abrir imagem no editor de texturas';
    button.onclick = () => pick(null);
    existingImport.before(button);
  }
  const isFiles = event => event.dataTransfer?.types.includes('Files');
  window.addEventListener('dragover', event => {
    if (!isFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  });
  window.addEventListener('drop', event => {
    if (!isFiles(event)) return;
    event.preventDefault();
    const files = event.dataTransfer.files;
    if (files.length === 1) void importFile(files[0], activeTarget());
    else report('Arraste uma imagem por vez.');
  });
}
