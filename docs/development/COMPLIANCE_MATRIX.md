# Distribution evidence matrix

This is a traceability record, not a legal opinion or certification. Public release approval remains pending. The current integration is intended for the owner's private beta repository.

| Gate | Current evidence | Status / remaining work |
| --- | --- | --- |
| Source integrity | Legacy application source is preserved; Rust lives in `rust-app/`. Frontend snapshot inventory and SHA-256 are checked by `scripts/frontend-input.cjs`. | Implemented; malformed, changed and extra inputs covered by regression tests. |
| Artifact identity | `scripts/rust-task.cjs` uses Cargo's emitted binary artifact; `scripts/rust-build-evidence.cjs` and the packager validate commit, source, generated frontend, executable and loader identity. | Implemented; final production package execution must be recorded per candidate. |
| Historical deliveries | Packager rejects existing delivery and ready directories. | Implemented; previous builds must remain preserved during promotion. |
| Third-party dependencies | Snapshot notices, Script API provenance, a CycloneDX inventory generated for the Windows Cargo target, available native texts and MPL source references accompany the package. | The inventory includes build and development packages. The bundled loader matches the official Microsoft SDK byte for byte and its license is included. Five crate notices are sourced from the documented upstream versions. Reconcile the actual linked components before public release. |
| Minecraft content | Vanilla assets and game fonts are acquired separately; they are not included in the verified frontend snapshot. | Full source/binary redistribution inventory remains a public-release gate. |
| Privacy and connections | Runtime imports can contain private form/chat/player data. Development snapshots remain local; external publication requires intentional action. | Complete data-flow, retention and network audit pending; no privacy certification claimed. |
| Project safety | Imported state is separate from source; runtime import must not overwrite unsaved documents. | Existing tests cover selected paths; broad real-game audit still pending. |
| Accessibility | Texture picker tests cover keyboard focus and narrow viewport layout. | Screen reader, assistive workflows and full WCAG 2.2/WCAG2ICT evaluation pending. |
| Windows distribution | Tauri/Windows x64 release pipeline; WebView2 and loader required. | No installer or signing certificate configured. Validate extracted package for every delivery. |
| Public legal terms | Root `LICENSE` retains owner rights. The package and Help menu use localized review texts from [docs/distribution](../distribution/). The owner confirmed the public contact, free editor and permitted commercial use of user-owned projects. | Legal bases, support retention review and final publication approval remain pending. |

Private integration review identified and corrected stale frontend inclusion, unproven cached EXE identity, missing notices, process failure handling and overwrite risks. This review does not establish universal runtime access, Minecraft rendering equality or readiness for public distribution.

## Distribution scope and references (28 November 2026)

| Item | Applicability and decision |
| --- | --- |
| EULA and terms | The current repository license is unchanged. The owner confirmed a free public binary and commercial use of projects to the extent users have the rights. The private beta text describes use by authorized participants and preserves statutory rights. Any broader redistribution or source license grant requires review. References: [Software Law, arts. 8–9](https://www.planalto.gov.br/ccivil_03/leis/l9609.htm) and [Consumer Code](https://planalto.gov.br/ccivil_03/leis/l8078compilado.htm), where applicable. |
| Privacy, retention and contacts | The notice identifies the responsible contact, local storage and optional remote operations. Complete legal bases, retention for support correspondence, recipients and transfers require a verified data-flow inventory. Do not assume small-operator exemptions. References: [LGPD, arts. 9 and 18](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm) and [ANPD small-operator regulation](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022). |
| Accessibility | Keyboard and focus regression covers the Help dialog. Evaluate the rest of the editor with NVDA and Narrator, text magnification, high contrast, adjustable time and alternatives to pointer actions. Desktop reference: [WCAG2ICT](https://www.w3.org/TR/wcag2ict-22/). The web distribution page needs its own audit for applicable [Brazilian Inclusion Law](https://planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13146.htm) requirements. |
| Branding and copyright | The beta documents include the unofficial product notice and distinguish pack assets from the editor license. Review the publication title, assets, page, and promotional materials under [Minecraft Usage Guidelines](https://www.minecraft.net/en-us/usage-guidelines). |
| Cookies, refunds and account deletion | Separate app policies are not applicable to the reviewed local beta. It has no account or billing flow. The WebView profile and external sites are separate, and the final distribution site still requires its own review. |
| Community and acceptable use | The private Discord channel is administered separately. Website, payments, online community moderation and international launch obligations depend on the eventual distribution and service model. |
| Security, support and compatibility lifecycle | The beta documents identify a support and disclosure email, WebView2 dependency and unsigned ZIP verification. Retention of support reports, final support commitments and end-of-life policy need owner review. |
