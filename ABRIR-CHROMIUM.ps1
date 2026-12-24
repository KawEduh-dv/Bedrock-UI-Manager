$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

function Stop-WithHelp([string]$Message) {
    Write-Host $Message
    exit 1
}

if (-not (Test-Path -LiteralPath 'node_modules\vite\bin\vite.js')) {
    Stop-WithHelp 'Faltam as dependências. Nesta pasta, rode pnpm install e pnpm build e abra de novo.'
}
if (-not (Test-Path -LiteralPath 'dist\index.html')) {
    Stop-WithHelp 'Falta gerar a interface. Nesta pasta, rode pnpm build e abra de novo.'
}
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { Stop-WithHelp 'O Node.js não foi encontrado. Instale o Node.js e abra de novo.' }

# Vale qualquer Chromium do computador, como nos testes web: o do Playwright, o Chrome ou o Edge.
$candidates = @(Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'ms-playwright\chromium-*\chrome-win*\chrome.exe') -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -ExpandProperty FullName)
foreach ($root in @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA)) {
    if ($root) {
        $candidates += Join-Path $root 'Google\Chrome\Application\chrome.exe'
        $candidates += Join-Path $root 'Microsoft\Edge\Application\msedge.exe'
    }
}
$chromiumPath = $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $chromiumPath) { Stop-WithHelp 'Nenhum navegador Chromium foi encontrado. Instale o Chrome ou o Edge e abra de novo.' }
if ($env:BUI_INICIAR_TESTE) {
    Write-Host "ABRIRIA $chromiumPath"
    exit 0
}

$url = 'http://127.0.0.1:4178'
try { $null = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2 } catch {
    Start-Process -FilePath $node.Source -ArgumentList 'node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4178','--strictPort' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        Start-Sleep -Milliseconds 300
        try { $null = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 1; $ready = $true; break } catch {}
    }
    if (-not $ready) { Stop-WithHelp 'O servidor local não abriu na porta 4178. Feche o programa que usa essa porta e abra de novo.' }
}
$profilePath = Join-Path $env:LOCALAPPDATA 'BedrockUIStudio\ChromiumProfile'
Start-Process -FilePath $chromiumPath -ArgumentList @(('--app=' + $url), ('--user-data-dir="' + $profilePath + '"'), '--no-first-run', '--no-default-browser-check')
