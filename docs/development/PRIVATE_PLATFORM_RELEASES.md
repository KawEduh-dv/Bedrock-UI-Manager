# Private multi-platform releases

Publish one private GitHub prerelease per milestone with Windows x64 ZIP, Debian amd64 package and Android ARM64 APK. Verify all three from the same clean versioned Git commit. Keep previous prereleases available. The Android internal signature is for private beta testing.

Collect the three packages and their test evidence in a staging directory. For each platform write `windows.json`, `linux.json` or `android.json` with `status`, `version`, `commit`, `bytes`, `sha256` and `target`. Windows additionally requires `extractedUi: "passed"`. Linux requires `extractedUi: "passed"` and `zoomReadable: true`. Android requires `signature: "verified"` and `deviceTest: "passed"`. Derive those values from the real platform logs or test receipts.

Run `node scripts/verify-private-platform-assets.cjs <staging-folder> <version> <commit>` before publishing. Attach all three binaries, the packaged source archive and SHA-256 checksums. Confirm private repository visibility, CI on the release commit, release tag, and remote asset digests before announcing.
