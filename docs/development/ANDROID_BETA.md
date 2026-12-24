# Android private beta

The Android edition uses Tauri with the same JSON UI editor and a restricted Rust document service. The file picker imports a local copy of JSON, JSONC or LANG. Saving writes to the app's document storage and keeps the original intact. Reopen saved copies through Recents. Keep external copies of the originals.

The first Android beta covers single-document editing. Pack management, vanilla resource installation, direct connection to Minecraft and advanced desktop export tools are outside this build's current scope. Android has a separate WebView and requires its own visual and assistive-technology testing.

With the Android SDK, NDK, JDK and Rust Android targets installed, run `pwsh -File scripts/build-android.ps1` from a checkout with the locked frontend dependencies installed. The script uses the pinned Tauri CLI. Generated Gradle sources are in `rust-app/gen/android`; build output is under that directory. Pass `-Target x86_64` for an x86-64 emulator. Sign the release APK with an authorized test or release signing key as appropriate. Verify the signature and test device installation before distributing.

On Windows, if the Tauri CLI finishes compiling Rust and Windows denies its JNI symbolic link, the script stages the target library using a verified copy. It generates the Kotlin activity and release-minification rules from the locked Tauri package before assembling the APK with Gradle. The script preserves Windows security settings and reports unrelated build failures through the original exit status.
