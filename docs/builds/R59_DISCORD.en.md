**Bedrock UI Studio — internal R59 build**

A new Windows x64 test build, still using the internal **0.7.14-beta.3** version.

• Edit relationships in the interaction debugger: change a binding's source, expression and target property, or remove only that relationship.
• Inheritance protection: inherited bindings provide access to their origin instead of silently copying the entire list into the instance.
• Undo/Redo tested for binding changes.
• Diagnostics for animations that use the same event to play/reset, or emit their own play event again when they finish.
• New custom offset animations start at the Design position, without an arbitrary displacement.

**Validation:** 531 unit tests passed and 1 was skipped. The portable executable launched and passed GUI checks for bindings, state textures, Undo/Redo, variables and the integrated animation workspace.

**Still in development:** repeatable inventory/crafting side-panel transitions and animation reset validation in Minecraft. Preview behavior does not prove in-game execution. This is **not the final 0.8 release**.

The executable is not digitally signed yet, so Windows/Edge reputation warnings may appear.

**Attached screenshots:** binding editor, relationship after applying changes, and inherited-binding protection — captured from the R59 executable using a temporary test document.

Download: attach `Bedrock-UI-Studio-0.7.14-beta.3-windows-x64.exe` from the R59 folder or add your distribution link.
