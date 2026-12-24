// Native engine payloads, isolated from resource-pack editing and rendering.
export function npcScenario(mode = 'student', count = 0) {
  count = Math.max(0, Math.min(6, Math.floor(Number(count) || 0)));
  const teacher = mode.startsWith('teacher'),
    advanced = mode === 'teacher-advanced';
  return {
    '$is_worldbuilder': teacher,
    '#title_text': 'NPC de teste',
    '#name_text': 'NPC de teste',
    '#dialogtext': 'Olá! Este diálogo é um dado de simulação.',
    '#teacher_view_visible': teacher,
    '#student_view_visible': !teacher,
    '#basic_visible': teacher && !advanced,
    '#advanced_visible': advanced,
    '#maximized_edit_visible': false,
    '#student_button_grid_dimensions': [3, Math.ceil(count / 3)],
    '#student_buttons_collection': Array.from({ length: count }, (_, i) => ({
      '#student_button_visible': true,
      '#student_button_text': 'Ação ' + (i + 1),
      '#is_url_button': false,
      '#is_command_button': true,
    })),
    '#skins_grid_dimensions': [3, 1],
    '#skins_collection': Array.from({ length: 3 }, (_, i) => ({ '#skin_index': i, '#skin_visible': true })),
    '#commands_enabled': true,
    '#add_buttons_enabled': true,
    '#action_count': 0,
    '#actions_collection': [],
  };
}
export function npcTransition(events, values, item) {
  if (!Object.hasOwn(values, '#teacher_view_visible')) return false;
  const add = events.find(e => ['button.add_command', 'button.add_url', 'button.delete_action'].includes(e));
  if (add) {
    const rows = (values['#actions_collection'] ??= []);
    if (add === 'button.delete_action') rows.splice(Number(item?.vars?.['#collection_index']) || 0, 1);
    else if (rows.length < 6)
      rows.push({
        '#is_url_action': add === 'button.add_url',
        '#is_command_action': add === 'button.add_command',
        '#action_text': '',
        '#button_name': 'Ação ' + (rows.length + 1),
        '#action_error_status': '',
        '#action_mode': 0,
      });
    values['#action_count'] = rows.length;
    values['#add_buttons_enabled'] = rows.length < 6;
    return true;
  }
  const event = events.find(e =>
    [
      'button.advanced_settings',
      'button.exit_advanced',
      'button.dialog_button',
      'button.exit_student_edit',
    ].includes(e),
  );
  if (!event) return false;
  const editing = event === 'button.dialog_button',
    advanced = event === 'button.advanced_settings';
  Object.assign(values, {
    '$is_worldbuilder': true,
    '#teacher_view_visible': !editing,
    '#student_view_visible': editing,
    '#basic_visible': !editing && !advanced,
    '#advanced_visible': advanced,
    '#maximized_edit_visible': false,
  });
  return true;
}
