import { scriptTextProducers } from './protocol-discovery.js';
self.onmessage = event => {
  const { files } = event.data,
    rows = [],
    errors = [];
  for (const [index, file] of files.entries()) {
    try {
      if (file.name.endsWith('.js'))
        rows.push(...scriptTextProducers(file.text).map(row => ({ ...row, file: file.name })));
      else if (file.name.endsWith('.mcfunction'))
        for (const [line, command] of file.text.split(/\r?\n/).entries()) {
          if (/^\s*#/.test(command)) continue;
          const match = command.match(/\btitle\s+(.+?)\s+(title|subtitle|actionbar)\s+(.+)$/);
          if (match)
            rows.push({
              file: file.name,
              line: line + 1,
              channel: match[2],
              message: match[3],
              exact: true,
              parts: [{ text: match[3] }],
            });
        }
    } catch (error) {
      errors.push({ file: file.name, message: error.message });
    }
    self.postMessage({ progress: index + 1, total: files.length });
  }
  self.postMessage({ rows, errors, complete: true });
};
