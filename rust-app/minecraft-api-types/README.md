# Minecraft Bedrock Script API type definitions

Bundled from the official `@minecraft` npm packages, used locally by Monaco for IntelliSense:

- `@minecraft/common` 1.3.0
- `@minecraft/server` 2.11.0
- `@minecraft/server-ui` 2.3.0

The packages declare the MIT license and Microsoft copyright headers. The definitions are not the Minecraft runtime; the addon still runs only in Bedrock. When an addon's manifest pins a different API version, suggestions may include newer or unavailable members. The form scanner never evaluates addon code.

`provenance.json` records exact registry versions, archive SHA-512 integrity and declaration SHA-256. All three declarations were compared byte-for-byte with those archives. The published tarballs contain no separate license file; `LICENSE-MIT.txt` supplies the standard MIT text using the packages' declared license and the copyright notice preserved in each definition. It is an added notice, not a file recovered from the tarballs.
