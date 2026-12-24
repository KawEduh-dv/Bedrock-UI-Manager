import './game-fonts.css';

// Mostra o arquivo gerado no build. Ele fica dentro do app.asar, onde a pessoa não chega sozinha.
export async function openThirdPartyNotices() {
  const text = await window.studio.thirdPartyNotices(),
    dialog = document.createElement('dialog'),
    heading = document.createElement('h2'),
    content = document.createElement('pre'),
    close = document.createElement('button');
  dialog.className = 'studio-tool third-party-notices';
  dialog.setAttribute('aria-label', 'Licenças de terceiros');
  heading.textContent = 'Licenças de terceiros';
  content.textContent = text;
  close.type = 'button';
  close.textContent = 'Fechar';
  close.onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove());
  dialog.append(heading, content, close);
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
