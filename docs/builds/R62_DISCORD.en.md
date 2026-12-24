**Bedrock UI Studio — internal build R62 (pre-0.8)**

• Cleaner Vanilla Library: icon tabs, tooltips, active-library overview and collapsed details. Imports, versions and advanced options remain available.
• New guided exercise: connect two buttons to a panel's entry and exit animations, test repeated cycles and return to the original document.
• Animation connections preserve Design geometry and animations driven by other events; conflicting event/property combinations are rejected.
• MCBE JSON UI Schemas review: three properties cross-checked against local game resources are now suggested in context: looping, wait_until_rendered_to_play and tts_skip_children. Flipbook options are grouped under Animations in the offline reference.

**Validation:** 546 unit tests passed, 1 skipped. Portable launcher and ASAR verified. The packaged app passed the exercise, Monaco suggestions and local import of 206 UI files and 4,123 images while preserving originals. Real ZIP import and offline reopening also passed in source.

**Still pending:** animation reset when closing/reopening Minecraft screens, native toggle transitions and remaining 0.8 criteria. Resource occurrence does not prove native execution. This is an internal build, not the final 0.8 release.

**Actual screenshots:** v08-r62-installed-library.png, v08-r62-transitions-tutorial.png and v08-r62-schema-completion.png. Captured from the packaged app, not Minecraft.

**Download:** attach the EXE from internal-2026-10-29-r62/windows. SHA-256: bdc38200e4705f4e4b7c69cab331f29308cd68b551305a40733c125f709b46e4.

The executable remains unsigned. SmartScreen reputation was not assessed; no Windows protection was changed.
