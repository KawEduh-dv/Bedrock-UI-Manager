// Test-only instrumentation. Survives the WebView's initial navigation.
module.exports = function installStartupTrace() {
  if (window.__studioStartupTrace) return;
  const trace = { commands: [], longTasks: [], phases: [], attachedAt: performance.now() };
  window.__studioStartupTrace = trace;
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) if (trace.longTasks.length < 200)
        trace.longTasks.push({ start: entry.startTime, durationMs: entry.duration });
    }).observe({ type: 'longtask', buffered: true });
  } catch {}
  const timer = setInterval(() => {
    const api = window.studio;
    if (api && !trace.invokeWrapped) {
      // Bridge methods are frozen; replace the containing window property only
      // in this isolated test profile, keeping original calls and receivers.
      const wrapped = { ...api };
      for (const name of ['defaults', 'index', 'context', 'watchResources', 'fonts', 'diskState']) {
        if (typeof api[name] !== 'function') continue;
        wrapped[name] = async (...args) => {
          const start = performance.now();
          try { return await api[name](...args); }
          finally {
            if (trace.commands.length < 2000) trace.commands.push({
              name, start, durationMs: performance.now() - start,
              items: Array.isArray(args[0]) ? args[0].length : undefined,
              paths: name === 'index' && Array.isArray(args[0]) ? args[0] : undefined
            });
          }
        };
      }
      window.studio = Object.freeze(wrapped);
      trace.invokeWrapped = window.studio === wrapped;
    }
    const phase = document.getElementById('status')?.textContent;
    if (phase && trace.phases.at(-1)?.text !== phase)
      trace.phases.push({ at: performance.now(), text: phase });
  }, 20);
  window.__stopStudioStartupTrace = () => { clearInterval(timer); return trace; };
};
