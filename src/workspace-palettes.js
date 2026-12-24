const storageKey = 'bedrock-workspace-palette-v1';
const palettes = ['ore', 'estrato', 'copper', 'amethyst'];
const translations = {
  pt: ['Paleta da interface', 'Cobre', 'Ametista'],
  en: ['Interface palette', 'Copper', 'Amethyst'],
  es: ['Paleta de la interfaz', 'Cobre', 'Amatista'],
  fr: ['Palette de l’interface', 'Cuivre', 'Améthyste'],
  de: ['Oberflächenpalette', 'Kupfer', 'Amethyst'],
  it: ['Tavolozza dell’interfaccia', 'Rame', 'Ametista'],
  ja: ['インターフェースの配色', '銅', 'アメジスト'],
  pl: ['Paleta interfejsu', 'Miedź', 'Ametyst'],
};

export function installWorkspacePalettes(settings) {
  let palette = localStorage.getItem(storageKey);
  const open = settings.open;
  const apply = value => {
    palette = palettes.includes(value) ? value : palettes[0];
    document.body.dataset.workspacePalette = palette;
  };
  apply(palette);

  settings.listeners.add((_values, key) => {
    if (key !== 'reset') return;
    localStorage.removeItem(storageKey);
    apply('ore');
    const openPalette = document.querySelector('dialog[open] [data-palette-field] select');
    if (openPalette) openPalette.value = palette;
  });

  settings.open = function (...args) {
    const dialog = open.apply(this, args);
    const theme = [...dialog.querySelectorAll('fieldset select')].find(
      select =>
        select.options.length === 2 &&
        select.options[0].value === 'dark' &&
        select.options[1].value === 'light',
    );
    if (!theme) return dialog;
    const field = document.createElement('label');
    field.className = 'field';
    field.dataset.paletteField = '';
    const caption = document.createElement('span');
    const select = document.createElement('select');

    const localize = () => {
      const lang = document.documentElement.lang.split('-')[0];
      const [label, copper, amethyst] = translations[lang] || translations.en;
      caption.textContent = label;
      select.replaceChildren(
        ...['Ore UI V4', 'Estrato', copper, amethyst].map((name, index) => new Option(name, palettes[index])),
      );
      select.value = palette;
    };
    localize();
    select.onchange = () => {
      apply(select.value);
      localStorage.setItem(storageKey, palette);
    };
    const languageObserver = new MutationObserver(localize);
    languageObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    dialog.addEventListener('close', () => languageObserver.disconnect(), { once: true });
    field.append(caption, select);
    (theme.closest('label') || theme).after(field);
    return dialog;
  };
}
