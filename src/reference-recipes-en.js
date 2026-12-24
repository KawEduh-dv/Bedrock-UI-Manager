// Texto em inglês das receitas da Biblioteca (src/reference-recipes.js), pela mesma ordem de
// passos. O nome em inglês já vem do campo english de cada receita.
// Ao mudar um passo em português, mude aqui também: test/reference-recipes-en.test.js confere que
// toda receita tem descrição e o mesmo número de passos.
export const recipeEnglish = {
  button_fade_in: {
    description:
      'A button emits button.reference.fade and the target panel references an alpha animation in anims. The example uses the white texture available in the Samples. Tested in the app; Minecraft validation pending.',
    steps: [
      'Click the button in the demo to start the effect; click again to repeat.',
      'Use Open example in editor to create a new document, separate from your project. Select trigger and open Interactions and data → Add action to set up another action.',
      'Save as and export with dependencies. Put the composition in a compatible Screen and test in Minecraft; a standalone main definition does not open a screen by itself.',
    ],
  },
  button_fade_out: {
    description:
      'A button emits button.reference.fade and the target panel references an alpha animation in anims. The example uses the white texture available in the Samples. Tested in the app; Minecraft validation pending.',
    steps: [
      'Click the button in the demo to start the effect; click again to repeat.',
      'Use Open example in editor to create a new document, separate from your project. Select trigger and open Interactions and data → Add action to set up another action.',
      'Save as and export with dependencies. Put the composition in a compatible Screen and test in Minecraft; a standalone main definition does not open a screen by itself.',
    ],
  },
  toggle_visibility: {
    description:
      'The view binding links #toggle_state to the visibility of another control. Use the same toggle to turn it on, off and on again. Tested in the app; Minecraft validation pending.',
    steps: [
      'Click the toggle in the demo. The panel appears and disappears through the binding.',
      'Open the example in the editor. Select toggle_menu and use Interactions and data → Add action → Show or hide another element; choose the target.',
      'Save, export and check the view name in the context of the Minecraft Screen. You do not need to invent a play_event to control visibility.',
    ],
  },
  button_animation_chain: {
    description:
      'Connect a whole animation from the Inspector. The next chain is specialized without changing the shared definition; click the button in this demo to start again.',
    steps: [
      'Select the button in the preview and expand Interactions and data in the Inspector.',
      'Click the + Add action icon and choose Play animation. Choose the affected element and the first definition of the animation, even if it has several keyframes.',
      'Review the target and apply. The app creates local definitions and connects every next segment; the shared definition stays intact.',
      'Turn on In Game to test. Click the button below, wait for it to finish and click again. The isolated preview restarts the chain without changing your project.',
      'In Minecraft, the event must be recognized in the context of the screen. The simulation does not prove that the game accepts a custom handler. Keep native events and test the export.',
    ],
  },
  numeric_text_conversion: {
    description:
      'Text input keeps leading zeros. The expression (0 + #raw) converts it to a number; concatenating afterwards gives 6, without the leading zero. Texture paths remain text.',
    steps: [
      'Change the test field between 06, 6 and 0012 and compare the two outputs. The project JSON does not change.',
      'In a view binding, use (0 + #raw) as the source to convert and pick another name as the target, for example #number.',
      'To show the number, another expression can use text + #number. A path that needs the zeros must use the original text.',
      'Alphanumeric text does not become a number by itself. The conversions page records differences between versions; test the screen in Minecraft.',
    ],
  },
  minute_texture_conversion: {
    description:
      'Subtracting the prefix leaves the suffix as text. The explicit conversion (0 + suffix) removes zeros before the path is concatenated. Compare both results without changing your project.',
    steps: [
      'Change 06:00 to 06:01 or 06:06 and compare minute00/minute0, minute01/minute1 and minute06/minute6.',
      'The precisions %.14s and %.12s count UTF-8 bytes, including the formatting sign. Changing the prefix requires adjusting the extraction.',
      'The minus operator between texts removes the prefix. For an explicit numeric conversion, use (0 + (#minute - #minute_variable)).',
      'Concatenate the numeric result to the path only after the conversion. If the real image name has 01, keep the original text.',
      'This demo uses the app resolver and the conversion documented by the Bedrock Wiki. Implicit behavior of each Minecraft version still needs to be compared in game.',
    ],
  },
  binding_texture_path: {
    description:
      'The binding produces a full path and the texture property references the target. The file must exist in the pack sources; a computed path does not create an image.',
    steps: [
      'The field starts with the texture generated only for this library. Change the path to see the unresolved reference, then restore the example.',
      'In the image control, set texture to the name of the target binding, for example #computed_texture.',
      'Add a view binding: source #chosen_path, target #computed_texture. The source can be an expression that returns text.',
      'In the real project, check the resolved path in the Inspector. textures/generator and textures/ui/generator are different folders; the app does not silently pick another image.',
      'The checker pattern of this library is not exportable. Pick a real image from the pack for your project and test with the data the game sends.',
    ],
  },
  action_form_title: {
    description:
      'The exact title picks a composition; everything else uses the vanilla long_form. The factory and the form_buttons collection keep the native generation and indexes.',
    steps: [
      'On Home or in File, open Action Form by title. Type the exact title the BP will send and the name of the layout file.',
      'Choose List or 3 × 3 grid, templates based on UI Tester. Use the + icon to add other titles to the same set.',
      'Confirm with the apply icon. The app creates server_form.json, the layouts in separate files and _ui_defs.json; it does not overwrite the open pack.',
      'Open the tab of the layout you want to edit. In the template_router, change #title_text in Simulate # / $ to check the variant and the normal fallback. The values are simulated, not something the BP actually sent.',
      'Export with File → Export UI and dependencies to a folder. Even when you edit one layout, the export includes the router and the other members of the set. A new RP folder avoids overwriting your pack; integrating with another server_form needs review.',
      'In Minecraft, test the same title, body and number of buttons as the BP and confirm the response indexes. Modal Forms keep the native route. Tests in the app do not prove native execution.',
      'The example below shows the earlier side-strip template, which is still available in the collapsible Earlier template section of the assistant.',
    ],
  },
  native_button_event: {
    description:
      'An input event is forwarded to a native handler. The button does not run arbitrary code; the handler must exist in the game screen.',
    steps: [
      'Select the button in the project and expand Interactions and data in the Inspector.',
      'Set the input event and the target in the actions; then edit the existing mappings directly in the Inspector.',
      'Use the simulation icon to test the states. The library demo does not close the app and does not prove the handler in Minecraft.',
    ],
  },
  toggle_images: {
    description:
      'Checked and unchecked point to different image controls. Editing pixels creates a copy and can replace only the reference of the chosen state.',
    steps: [
      'Select the toggle and expand State textures.',
      'Click the pencil on the Checked state thumbnail. Draw and choose a name and path in the footer.',
      'Use Save copy and apply to control; check that the Unchecked state still uses its texture. Undo reverts the link without deleting the copy.',
    ],
  },
  radio_tabs: {
    description:
      'A group of toggles works as a radio group and each page depends on the state of its button. The preset is a composition; no made-up checkbox or radio type is invented.',
    steps: [
      'Open the pages/tabs preset and choose two options with different titles.',
      'Select the option in the preview to inspect radio_toggle_group and the initial state.',
      'Use Interactions and data to examine the bindings; test the exclusivity in the project simulation. The library shows an isolated scene.',
    ],
  },
  text_input: {
    description:
      'The text box receives content through a context binding; an output can observe that value. The real data must exist in the game or be set up in the app scenario.',
    steps: [
      'Select the text box and use Configure new actions and bindings in the Inspector.',
      'Set the real source in $text_edit_box_content_binding_name; do not replace the binding with an invented handler.',
      'In In Game, type and check the dependent controls. The scene in this explanation is illustrative; change the texts in the demo JSON without touching the project.',
    ],
  },
  uv_regions: {
    description:
      'Three icons use different UV regions of the same image. The pixel editor opens the full original texture; uv and uv_size still limit the region the control uses.',
    steps: [
      'Select an icon and note uv and uv_size in the Inspector.',
      'Open the pencil on the thumbnail, edit the region you want and apply a copy.',
      'Check that the crops are unchanged and that the other icons did not start using the copy by mistake.',
    ],
  },
  responsive: {
    description:
      'Change the size of the parent panel to compare the children in percentages. The offsets belong to the parent, not to the screen.',
    steps: [
      'Change the panel size from [240,120] to [180,100] and apply only to the demo.',
      'Watch the image keep its 8px margin and its width relative to the parent.',
    ],
  },
  nine_slice: {
    description:
      'Compare the sliced texture with fixed borders at two sizes. The lab texture is generated in the app.',
    steps: [
      'Change the size of the second image and apply.',
      'Change nineslice_size between 2 and 6 and compare the borders; validate the real texture in Minecraft.',
    ],
  },
  anchors: {
    description: 'Three controls use positions relative to different corners of the same parent.',
    steps: [
      'Change the size of the parent panel and watch the corners.',
      'Change anchor_to and anchor_from together to compare where the offset starts.',
    ],
  },
  formatted_text: {
    description: '§ codes stay in the original text and are drawn as segments with colors and reset.',
    steps: [
      'Swap the codes §e and §b and apply.',
      'Change the label width to check line wrapping, alignment and shadow.',
    ],
  },
  stack: {
    description:
      'The Stack Panel arranges its children in flow. Changing each height moves the ones after it.',
    steps: [
      'Change orientation from vertical to horizontal.',
      'Compare how the size of the children matters; free offsets do not replace the flow rules.',
    ],
  },
  grid: {
    description: 'A 2×2 grid keeps the positions of the four controls through grid_position.',
    steps: [
      'Swap the grid_position of two children to rearrange them without removing them from the parent.',
      'Change grid_dimensions and the size of the Grid to compare the cells.',
    ],
  },
  layers: {
    description:
      'Three images overlap with explicit layer and transparency. Also use the 3D inspection of the workspace to see the stack.',
    steps: [
      'Swap layer between the images and apply to compare the order.',
      'Compare the declared layer with the effective layer inherited from the parent in the Inspector.',
    ],
  },
  motion: {
    description:
      'An animation reference moves an image between two offsets. Playback and time in the library are isolated from the project.',
    steps: [
      'Click Play example and move the demo playhead.',
      'Change from, to, duration or easing and apply; this does not modify the open project.',
    ],
  },
};
