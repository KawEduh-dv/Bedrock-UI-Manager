param([switch]$Apply)
$ErrorActionPreference = 'Stop'
$projectPath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$candidates = [Collections.Generic.List[string]]::new()
foreach ($relative in @('release', 'beta/builds')) {
    $candidate = Join-Path $projectPath $relative
    if (Test-Path -LiteralPath $candidate) { $candidates.Add($candidate) }
}
$artifactPath = Join-Path $projectPath 'artifacts'
foreach ($dir in Get-ChildItem -LiteralPath $artifactPath -Directory) {
    if ($dir.Name -notmatch '^(internal-|personal-beta$)') { continue }
    foreach ($unpacked in Get-ChildItem -LiteralPath $dir.FullName -Recurse -Directory -Filter 'win-unpacked') { $candidates.Add($unpacked.FullName) }
    foreach ($binary in Get-ChildItem -LiteralPath $dir.FullName -Recurse -File | Where-Object { $_.Extension -in @('.exe','.zip','.7z','.AppImage','.deb') }) {
        if (-not ($candidates | Where-Object { $binary.FullName.StartsWith($_ + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) })) { $candidates.Add($binary.FullName) }
    }
}
$migrationPath = Join-Path $artifactPath 'rust-migration'
foreach ($dir in Get-ChildItem -LiteralPath $migrationPath -Directory) {
    if ($dir.Name -match '^(distributed|portable|regressions-.+|benchmark-.+)$') { $candidates.Add($dir.FullName) }
}
foreach ($dir in Get-ChildItem -LiteralPath (Join-Path $migrationPath 'kpc') -Directory -Filter 'run-*') { $candidates.Add($dir.FullName) }
$report = @()
foreach ($candidate in $candidates | Select-Object -Unique) {
    $targetPath = [IO.Path]::GetFullPath($candidate)
    if (-not $targetPath.StartsWith($projectPath + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Destino fora do projeto.' }
    $relative = $targetPath.Substring($projectPath.Length + 1)
    if ($relative -notmatch '^(release$|beta[\\/]builds$|artifacts[\\/])' -or $relative -match 'recovered-app|delivery|baseline-') { throw ('Destino não permitido: ' + $relative) }
    $item = Get-Item -LiteralPath $targetPath
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Link não permitido na limpeza.' }
    $bytes = if ($item.PSIsContainer) { (Get-ChildItem -LiteralPath $targetPath -Recurse -File -Force | Measure-Object Length -Sum).Sum } else { $item.Length }
    $report += [pscustomobject]@{path=$relative;bytes=$bytes;removed=[bool]$Apply}
    if ($Apply) { Remove-Item -LiteralPath $targetPath -Recurse -Force }
}
$report | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $migrationPath 'storage-cleanup.json') -Encoding utf8
[pscustomobject]@{Applied=[bool]$Apply;Entries=$report.Count;GiB=[math]::Round(($report | Measure-Object bytes -Sum).Sum / 1GB,2)} | ConvertTo-Json -Compress
