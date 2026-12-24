param(
    [ValidateSet('aarch64','x86_64')]
    [string]$Target = 'aarch64'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (!$env:ANDROID_HOME -or !(Test-Path -LiteralPath $env:ANDROID_HOME)) {
    throw 'Set ANDROID_HOME to the Android SDK directory.'
}
if (!$env:JAVA_HOME -or !(Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin/java.exe'))) {
    throw 'Set JAVA_HOME to the JDK supported by Android Studio.'
}
$nativeRoot = Join-Path $root 'rust-app'
$logDir = Join-Path $root 'artifacts/android'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
& node (Join-Path $PSScriptRoot 'prepare-rust-frontend.cjs')
if ($LASTEXITCODE) { exit $LASTEXITCODE }

Push-Location $nativeRoot
try {
    if (!(Test-Path -LiteralPath 'gen/android/gradlew.bat')) {
        $manifestFile = (Resolve-Path -LiteralPath 'Cargo.toml').Path
        $manifestBefore = [IO.File]::ReadAllText($manifestFile)
        & npm run -- tauri android init --ci --skip-targets-install
        $initExit = $LASTEXITCODE
        $manifestAfter = [IO.File]::ReadAllText($manifestFile)
        if ($manifestAfter -ne $manifestBefore) {
            if ($manifestAfter.Replace('optional = true , features = []','optional = true') -cne $manifestBefore) {
                throw 'Android initialization changed Cargo.toml unexpectedly. Review its diff before building.'
            }
            [IO.File]::WriteAllText($manifestFile, $manifestBefore)
        }
        if ($initExit) { exit $initExit }
    }

    $manifestPath = (Resolve-Path -LiteralPath 'gen/android/app/src/main/AndroidManifest.xml').Path
    $manifest = [IO.File]::ReadAllText($manifestPath)
    $mainActivity = [regex]::new('<activity\b(?:(?!>).)*android:name="\.MainActivity"(?:(?!>).)*>', [Text.RegularExpressions.RegexOptions]::Singleline)
    if ($mainActivity.Matches($manifest).Count -ne 1) { throw 'Android MainActivity is missing or ambiguous.' }
    $resizingManifest = $mainActivity.Replace($manifest, {
        param($activity)
        if ($activity.Value -match '\bandroid:windowSoftInputMode="[^"]+"') {
            return [regex]::Replace($activity.Value, '\bandroid:windowSoftInputMode="[^"]+"', 'android:windowSoftInputMode="adjustResize"')
        }
        return $activity.Value.Replace('android:name=".MainActivity"', 'android:name=".MainActivity" android:windowSoftInputMode="adjustResize"')
    })
    if ($manifest -cne $resizingManifest) { [IO.File]::WriteAllText($manifestPath, $resizingManifest) }

    $package = (Get-Content -LiteralPath 'tauri.conf.json' -Raw | ConvertFrom-Json).identifier
    if ($package -cnotmatch '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$') { throw 'Invalid Android application identifier.' }
    $activityDirectory = "gen/android/app/src/main/java/$($package.Replace('.','/'))"
    $activityPath = (Resolve-Path -LiteralPath (Join-Path $activityDirectory 'MainActivity.kt')).Path
    $activitySource = [IO.File]::ReadAllText((Join-Path $nativeRoot 'android/MainActivity.kt')).Replace('__APPLICATION_ID__', $package)
    if ([IO.File]::ReadAllText($activityPath) -cne $activitySource) { [IO.File]::WriteAllText($activityPath, $activitySource) }
    $palettePath = Join-Path (Split-Path -Parent $activityPath) 'PaletteExportPlugin.kt'
    $paletteSource = [IO.File]::ReadAllText((Join-Path $nativeRoot 'android/PaletteExportPlugin.kt')).Replace('__APPLICATION_ID__', $package)
    if (!(Test-Path -LiteralPath $palettePath) -or [IO.File]::ReadAllText($palettePath) -cne $paletteSource) {
        [IO.File]::WriteAllText($palettePath, $paletteSource)
    }

    # A shared Cargo cache can reuse Tauri's build script without regenerating its Kotlin files in this checkout.
    $triple = "$Target-linux-android"
    $cargo = & cargo metadata --locked --format-version 1 --filter-platform $triple --no-default-features --features mobile
    if ($LASTEXITCODE) { throw 'Could not identify the locked Cargo artifacts for Android.' }
    $metadata = ($cargo -join [Environment]::NewLine) | ConvertFrom-Json
    $tauri = @($metadata.packages | Where-Object name -CEQ 'tauri')
    if ($tauri.Count -ne 1) { throw 'Expected one locked Tauri dependency.' }
    $tauriMobile = Join-Path (Split-Path -Parent $tauri[0].manifest_path) 'mobile'
    $generated = (New-Item -ItemType Directory -Force -Path (Join-Path $activityDirectory 'generated')).FullName
    $templates = @(Get-ChildItem -LiteralPath (Join-Path $tauriMobile 'android-codegen') -File -Filter '*.kt')
    if ('TauriActivity.kt' -cnotin $templates.Name) { throw 'The locked Tauri source does not contain TauriActivity.kt.' }
    foreach ($template in $templates) {
        $content = [IO.File]::ReadAllText($template.FullName).Replace('{{package}}', $package).Replace('{{library}}', 'bedrock_ui_manager_rust')
        $file = Join-Path $generated $template.Name
        if (!(Test-Path -LiteralPath $file) -or [IO.File]::ReadAllText($file) -cne $content) {
            [IO.File]::WriteAllText($file, $content)
        }
    }
    $keepRules = [IO.File]::ReadAllText((Join-Path $tauriMobile 'proguard-tauri.pro')).Replace('$PACKAGE', $package)
    $keepPath = Join-Path (Resolve-Path -LiteralPath 'gen/android/app').Path 'proguard-tauri.pro'
    if (!(Test-Path -LiteralPath $keepPath) -or [IO.File]::ReadAllText($keepPath) -cne $keepRules) {
        [IO.File]::WriteAllText($keepPath, $keepRules)
    }

    $log = Join-Path $logDir "build-$Target.log"
    & npm run -- tauri android build --ci --target $Target --apk --split-per-abi --features mobile -- --no-default-features --locked > $log 2>&1
    $status = $LASTEXITCODE
    Get-Content -LiteralPath $log -Tail 35 | ForEach-Object { if ($_.Length -le 500) { $_ } else { $_.Substring(0,500) + ' … (full line in log)' } }
    if (!$status) { exit 0 }

    # The CLI may complete Cargo before Windows denies the final JNI symlink.
    $buildOutput = Get-Content -LiteralPath $log -Raw
    if ($buildOutput -notmatch '(?m)Finished .release. profile' -or
        $buildOutput -notmatch 'Creation symbolic link is not allowed for this system') {
        exit $status
    }
    $gradleArch = if ($Target -eq 'aarch64') { 'arm64' } else { 'x86_64' }
    $abi = if ($Target -eq 'aarch64') { 'arm64-v8a' } else { 'x86_64' }
    $activityTask = if ($Target -eq 'aarch64') { 'Arm64' } else { 'X86_64' }

    $library = Join-Path $metadata.target_directory "$triple/release/libbedrock_ui_manager_rust.so"
    if (!(Test-Path -LiteralPath $library -PathType Leaf)) { throw "Compiled JNI library missing: $library" }
    if (!(Test-Path -LiteralPath (Join-Path $generated 'WryActivity.kt') -PathType Leaf)) {
        throw 'Expected Tauri-generated WryActivity.kt before assembling the APK.'
    }

    $jniDirectory = New-Item -ItemType Directory -Force -Path "gen/android/app/src/main/jniLibs/$abi"
    $jniLibrary = Join-Path $jniDirectory.FullName (Split-Path -Leaf $library)
    $existing = Get-Item -LiteralPath $jniLibrary -ErrorAction SilentlyContinue
    if ($existing -and ($existing.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Refusing to overwrite a link: $jniLibrary"
    }
    Copy-Item -LiteralPath $library -Destination $jniLibrary
    $nativeHash = (Get-FileHash -LiteralPath $library).Hash
    if ($nativeHash -cne (Get-FileHash -LiteralPath $jniLibrary).Hash) {
        throw 'JNI library copy has a different SHA-256.'
    }
    $gradleLog = Join-Path $logDir "gradle-$Target.log"
    Push-Location 'gen/android'
    try {
        $gradleArgs = @(
            ":app:assemble${activityTask}Release", '-x', "rustBuild${activityTask}Release",
            "-PtargetList=$Target", "-ParchList=$gradleArch", "-PabiList=$abi", '-Pkotlin.incremental=false'
        )
        $variant = "${gradleArch}Release"
        $mergedDirectory = "app/build/intermediates/merged_native_libs/$variant"
        $isCurrent = {
            $merged = @(Get-ChildItem -LiteralPath $mergedDirectory -Recurse -File -Filter (Split-Path -Leaf $library) -ErrorAction SilentlyContinue |
                Where-Object { $_.Directory.Name -ceq $abi })
            $merged.Count -eq 1 -and $nativeHash -ceq (Get-FileHash -LiteralPath $merged[0].FullName).Hash
        }
        & .\gradlew.bat --build-cache @gradleArgs > $gradleLog 2>&1
        $gradleStatus = $LASTEXITCODE
        if (!$gradleStatus -and !(& $isCurrent)) {
            'Gradle reused stale JNI inputs. Repackaging from the verified Cargo library.' | Add-Content -LiteralPath $gradleLog
            & .\gradlew.bat --no-build-cache --no-configuration-cache --rerun-tasks @gradleArgs >> $gradleLog 2>&1
            $gradleStatus = $LASTEXITCODE
            if (!$gradleStatus -and !(& $isCurrent)) { throw 'The assembled APK still uses a different Cargo library.' }
        }
        Get-Content -LiteralPath $gradleLog -Tail 20
        exit $gradleStatus
    } finally {
        Pop-Location
    }
} finally {
    Pop-Location
}
