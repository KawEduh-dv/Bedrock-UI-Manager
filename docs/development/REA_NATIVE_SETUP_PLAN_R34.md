# Plano local REA — 26/10/2026

Diagnóstico: MCP Codex/REA6.7.0 alinhado. Backend Ghidra ausente. Java8 disponível; diretórios Java25 existem, mas sem java.exe/javac.exe. Não alterar essas instalações. Não reinstalar MCP/skills nem configurar outros clientes.

Mudança proposta, aguardando aprovação humana:

1. Baixar apenas distribuições ZIP oficiais, conferir SHA256 antes de extrair em `C:/Users/KawEduh.DESKTOP-1MNB16I/.local/share/rea-tools/`.
2. Ghidra12.1.4: https://github.com/NationalSecurityAgency/ghidra/releases/download/Ghidra_12.1.4_build/ghidra_12.1.4_PUBLIC_20260921.zip —569649598bytes, SHA256 ddac49f903da9d5bac833e5cc79395098b9c33cfd3279be5f31bd00387d2d4db. Pasta esperada ghidra_12.1.4_PUBLIC.
3. TemurinJDK21.0.12.1+1x64: https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.12.1%2B1/OpenJDK21U-jdk_x64_windows_hotspot_21.0.12.1_1.zip —205073461bytes, SHA256 f9d6e191ab098c0d416e7d588a24420a8621cd2f4720dab2459b8b7b2d2d8b4e. Confirmar nome raiz no ZIP antes de configurar JAVA_HOME. Downloads somam aproximadamente775MB; extração/análise usam espaço adicional. C: com cerca11.5GB livres no diagnóstico.
4. Testar doctor com GHIDRA_INSTALL_DIR/JAVA_HOME restritos ao processo e caminhos absolutos, sem substituir Java/PATH global.
5. Criar backup exclusivo `C:/Users/KawEduh.DESKTOP-1MNB16I/.codex/config.toml.rea-r34.bak` (não sobrescrever) e adicionar somente ambiente de `[mcp_servers.rea.env]` em `C:/Users/KawEduh.DESKTOP-1MNB16I/.codex/config.toml`, com GHIDRA_INSTALL_DIR/JAVA_HOME correspondentes. Preservar outros campos/servidores. Mostrar diff do plano antes de aplicar se divergir deste escopo. Nenhuma substituição de skill planejada; dry-run atual não propôs alterações.
6. Validar CLI sobre Aseprite, registrar evidência/limites e encerrar sessão. MCP já em execução pode exigir reconectar/reiniciar para ler o novo ambiente. Não reiniciar o aplicativo do usuário automaticamente.

Fontes: docs oficiais REA docs/installation.md e docs/windows-ghidra-p0.md; releases GitHub oficiais NSA/Ghidra; API oficial Adoptium. Artefatos de diagnóstico em v08-r34-rea-doctor.json, v08-r34-rea-setup-current-plan.json, v08-r34-ghidra-releases.json e v08-r34-jdk-release.json.

Este plano não dá acesso a binários Minecraft protegidos por WindowsApps/ACL. Não remove proteções, MOTW ou exclusões; não envia binários/código do usuário. GhidraWindows tem escopo de análise estática somente leitura, sem paridade de automação GUI.
