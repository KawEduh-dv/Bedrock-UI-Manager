$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path $PSScriptRoot -Parent
$logRoot = Join-Path $taskRoot 'artifacts/rust-migration'
New-Item -ItemType Directory -Force -Path $logRoot | Out-Null
$toolRoot = Join-Path $env:LOCALAPPDATA 'CodexDev/rust'
New-Item -ItemType Directory -Force -Path $toolRoot | Out-Null
$env:CARGO_HOME = Join-Path $toolRoot 'cargo'
$env:RUSTUP_HOME = Join-Path $toolRoot 'rustup'
$installer = Join-Path $toolRoot 'rustup-init.exe'
if (!(Test-Path -LiteralPath $installer)) {
    Invoke-WebRequest 'https://win.rustup.rs/x86_64' -OutFile $installer -UseBasicParsing
}
$ErrorActionPreference = 'Continue'
& $installer -y --no-modify-path --profile minimal --default-host x86_64-pc-windows-gnu --default-toolchain stable *> (Join-Path $logRoot 'rustup-install.log')
if ($LASTEXITCODE -ne 0) { throw 'Falha no rustup; consulte rustup-install.log' }
& (Join-Path $env:CARGO_HOME 'bin/rustup.exe') component add rustfmt clippy *> (Join-Path $logRoot 'rustup-components.log')
& (Join-Path $env:CARGO_HOME 'bin/cargo.exe') --version
