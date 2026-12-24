# Fontes do Minecraft

O editor consulta a instalação Bedrock registrada no Windows, incluindo Preview, e escolhe a versão instalada mais recente disponível. Copia fontes dos diretórios HBUI/Ore UI e vanilla para seu próprio cache e registra SHA-256, origem, família e versão. Não altera arquivos do jogo nem instala fontes globalmente no Windows.

Nesta máquina, foram validados **21 arquivos, 31.263.300 bytes**, da instalação **1.26.6301.0**: Five e variantes, Five v3, Seven, Seven Pixel Perfect e variantes, Ten e famílias Noto de vários idiomas.

O cache fica em `%APPDATA%/bedrock-ui-manager-rust/fonts/automatic`. Na próxima abertura, mudanças na instalação atualizam o índice e as cópias necessárias. Se o jogo deixar de estar disponível, as fontes já obtidas continuam utilizáveis offline. Cópias antigas são preservadas.

Todas as fontes encontradas ficam no cache, mas a prévia carrega apenas as três famílias usadas pelo renderer: `MinecraftFive`, `MinecraftSeven` e `MinecraftTen`. Five v3 e Seven Pixel Perfect regulares têm prioridade sobre versões antigas e sobre variantes bold/italic. O teste real confirmou as três famílias como FontFace carregadas no WebView.

Sem cópias locais, Seven e Ten podem ser baixadas automaticamente do repositório oficial da Mojang:

- [MinecraftSeven.ttf](https://raw.githubusercontent.com/Mojang/web-theme-bootstrap/main/assets/fonts/MinecraftSeven.ttf).
- [MinecraftTen.ttf](https://raw.githubusercontent.com/Mojang/web-theme-bootstrap/main/assets/fonts/MinecraftTen.ttf).

Esses arquivos são do repositório web oficial; não garantem a revisão mais recente do jogo. O cache de download é verificado após sete dias. Uma falha de rede preserva a cópia anterior. Downloads têm limites de tamanho e tempo e são validados antes da gravação.

Não foi confirmada uma URL oficial atual equivalente para Five; ela vem da instalação ou de importação manual. Em Configurações → Fontes do jogo, podem ser adicionados TTF, OTF, WOFF e WOFF2 reconhecidos. Fontes importadas manualmente têm prioridade sobre a aquisição automática. WOFF/WOFF2 também são validados pelo WebView ao carregar.

O pacote não embute as fontes proprietárias copiadas da instalação. Arquivos fornecidos para futura distribuição interna podem ser incorporados em outra etapa; isso não é necessário nesta instalação, onde a aquisição automática foi comprovada.
