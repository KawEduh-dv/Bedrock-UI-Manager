import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { embeddedFonts } from './scripts/embedded-fonts-plugin.mjs';
import { thirdPartyNotices } from './scripts/third-party-notices.mjs';

const notices = thirdPartyNotices();
// A versão só existe no package.json: o rodapé e a interface recebem o valor aqui.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const appVersion = {
  name: 'app-version',
  transformIndexHtml: html => html.replaceAll('%APP_VERSION%', version),
};

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [appVersion, embeddedFonts(), notices.main],
  worker: { plugins: () => [notices.worker] },
});
