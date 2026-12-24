**Bedrock UI Studio — internal R60 build for Windows**

• Import vanilla resources from the local Minecraft installation, including folders containing `.brarchive` files.
• Read large containers on demand, enforce size limits and reject conflicting files; identical duplicates are recognized.
• Event editor fix: choosing “No extra reset event” now removes the event from the linked animation copy without silently restoring an inherited default. Imported reset events remain preserved by default.
• The debugger labels toggle events synthesized by the preview as “simulation only”, even when their identifiers look native.

**Testing:** 539 unit tests passed and 1 was skipped. The portable executable passed checks for state textures, Undo/Redo, variables and the animation workspace. Packaged-app checks imported 206 UI files and 4,123 images from the local installation; reset editing passed Undo/Redo and save/reopen checks. Original resources were preserved.

**Still pending:** Minecraft validation of repeatable side-panel transitions and reset after closing/reopening. This build does not establish that the native lifecycle issue is fixed and is not the final 0.8 release.

**Actual screenshots attached:** activated local library, UI search from Home and reset configuration. Captured from the packaged R60 executable with a temporary profile. Screenshots do not prove in-game behavior.

**Download:** attach the EXE from `internal-2026-10-29-r60/windows` or add the distribution link. SHA-256: `9af0d05014c979cef8b90485f32b4bd623f5df870d83a25274af32afd79dc985`.

The executable is not digitally signed. SmartScreen reputation was not assessed; Windows protections were not changed.
