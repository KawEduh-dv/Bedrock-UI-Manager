This directory contains the owner-provided Bedrock UI Manager 0.7.14-beta.3 compiled frontend used by the transitional Rust application. It does not replace the separately maintained Electron source at the repository root.

Do not edit the snapshot in place. `frontend-base-manifest.json` records every permitted input and its SHA-256. `scripts/prepare-rust-frontend.cjs` verifies that inventory and writes the adapted resources to the ignored `rust-app/frontend/` directory. Current adaptations and new modules live outside the snapshot. No installed application or proprietary Minecraft game assets are required to prepare this frontend.

Bundled third-party notices are retained under `licenses/`. Minecraft fonts and vanilla resources are acquired separately from authorized local installations or official upstream downloads and are not included here.
