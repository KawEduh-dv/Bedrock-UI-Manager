# REA/Aseprite — investigação local,26/10/2026

Escopo: confirmar engine funcional, investigar paleta/ferramentas/camadas da instalação indicada e orientar implementação própria do Studio. Sem execução/injeção no Aseprite nem cópia de código/skins/paletas comerciais. Uma análise estática não demonstra comportamento em runtime.

## Identidade e reparo

- REA MCP6.7.0 conectado; open_binary identificou Aseprite.exe como PEx64, SHA25615763843627d4f9da86e5feaa2c2136dbb7b2e7298debb964507865598c69529. A primeira search_strings retornou provider_unavailable: nenhum Ghidra/IDA configurado. Isso não era acesso negado ao Aseprite.
- Doctor confirmou registro Codex alinhado. Não foi reinstalado o MCP/skill nem alterado outro cliente. Java8 era o único executável disponível; pastas Java25 incompletas preservadas.
- Plano REA_NATIVE_SETUP_PLAN_R34.md aprovado explicitamente pelo humano. Ghidra12.1.4/JDK21.0.12.1+1 oficiais baixados, SHA256 conferidos antes de extrair em `.local/share/rea-tools/`. Doctor instalado: todos os checks Ghidra passaram, including JDK64bit/native decompiler/NTFS ownership.
- Somente GHIDRA_INSTALL_DIR e JAVA_HOME adicionados a `[mcp_servers.rea.env]` em `.codex/config.toml`; backup exclusivo `.codex/config.toml.rea-r34.bak`. Java/PATH global preservados. MCP ativo anterior não lê ambiente retroativamente; CLI usa caminhos explícitos enquanto reconexão do Codex não ocorrer.

## Evidência e limites

1. `v08-r34-rea-thumbnailer-analysis.json`: análise real Ghidra12.1.4 do aseprite-thumbnailer.dll,9766 procedimentos,1005strings definidas,12segmentos. EvidenceID `ev_02c35543c78fe6f280bc8bd90584e3e6547b57067a56f391ee7c8d39e51832a0`. Snapshot próprio preservado. Perfil local desliga Decompiler Parameter ID/Decompiler Switch Analysis; nomes e referências podem ser menos completos. PDB não carregado/estado desconhecido. Não é análise do editor inteiro nem prova de reprodução da paleta.
2. `v08-r34-rea-aseprite-analysis.json`: tentativa executável inteiro com perfil padrão excedeu330000ms após iniciar Ghidra/análise. Timeout preservado; não apresentado como sucesso.
3. `v08-r34-rea-aseprite-palette-search.json`: tentativa focada do executável,600000ms, sem os dois analisadores de decompilação em massa. Terminou provider_timeout, sem evidência de strings/funções. `v08-r35-rea-aseprite-palette-search.json` desligou também Windows x86 PE RTTI Analyzer, após logs de TypeDescriptor; também terminou por timeout600000ms. Não repetir esses perfis idênticos como se a análise estivesse só esperando. O executável principal não foi decompilado nesta etapa.
4. Arquivos locais `data/gui.xml`, `data/strings/en.ini`, `data/pref.xml` examinados pelo filesystem, não como evidência de decompilação REA. Eles declaram tamanho de paleta/amostras, seletores RGB/RYB/normal-map, ordenar/gradientes, pixel-perfect e comandos de camadas. Capturas humanas mostram menus. Isso confirma presença declarada, não algoritmos internos.
5. Após reconexão do servidor pelo cliente, `v08-r35-rea-mcp-status.json` confirmou Ghidra available no MCP ativo, versão12.1.4/JDK21 e catálogo alinhado6.7.0, sem alvo aberto/cleanup pendente. Já não é necessário pedir que o usuário reinicie o Codex para carregar esse ambiente.
6. `v08-r35-rea-aseprite-resources.json`: inspect_pe_resources do Aseprite.exe principal retornou26recursos/56entradas examinadas com SHA do alvo conferido; EvidenceID `ev_045de48ed381c66e9e077750d28194e8ecff62df351f68126c5993e2182c3910`. Esta é inspeção estática de recursos PE, não análise de algoritmos nem execução do editor.

## Aplicação no Studio

Implementados algoritmos próprios: ramps RGB/HSV, sort estável H/S/V/luminância linear/R/G/B/alpha, tamanho de amostra, biblioteca pesquisável com faixas e presets matemáticos originais. GPL importa/exporta RGB; presets internos guardam RGBA. Histórico próprio de paleta não muda histórico/pixels do documento. Não foi reutilizado código Aseprite.

RYB, normal-map selector, pixel-perfect, cels/frames/onion skin, indexado e grupos continuam pendentes no editor de textura. Reusar nomes de recursos não significa ter100% da engine. Minecraft EPERM permanece independente do reparo REA; nenhuma ACL/antivírus/MOTW alterada.

Referências: https://github.com/morluto/rea ; docs/installation.md ; docs/windows-ghidra-p0.md ; instalação Aseprite fornecida e capturas humanas.
