# Fontes

`NotoSans-Regular.woff2` é a fonte padrão da interface e o substituto das fontes do jogo. Ela está no repositório e vai no aplicativo, sob a SIL Open Font License (texto em `public/licenses/NotoSans-OFL-1.1.txt`).

As fontes do Minecraft têm direitos autorais e não são redistribuídas. Para trabalhar com elas no desenvolvimento, coloque aqui as suas cópias com estes nomes:

- `Minecraft-Seven_v2.woff2`
- `Minecraft-Fivev2.woff2`
- `MinecraftTen.ttf`

O `.gitignore` deixa esses arquivos fora do git, e `pnpm build` deixa fora do `dist`. Executando pelo repositório, o aplicativo lê esta pasta em tempo de execução. O executável não tem esta pasta: lá a pessoa usa **Configurações > Fontes do jogo > Adicionar fontes**, que copia as fontes para `userData/fonts`.

## Build pessoal

Para um executável só seu, com as fontes dentro, defina `BEDROCK_UI_EMBED_FONTS=1` no build e no empacotamento:

```powershell
$env:BEDROCK_UI_EMBED_FONTS = '1'
pnpm portable
```

Nunca distribua esse arquivo. Sem a variável, `build-portable.cjs` e `build-beta.cjs` param quando acham no `dist` uma fonte com o nome Minecraft ou com copyright da Mojang.
