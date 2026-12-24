(() => {
  const started = performance.now();
  const timer = setInterval(async () => {
    const errors = (window.__studioStartupFailures || []).slice(0, 8).map(error => String(error).slice(0, 500));
    const menu = Boolean(document.getElementById('studio-menu-help'));
    const tabs = document.getElementById('tabs')?.textContent || '';
    const canvas = document.querySelector('canvas');
    const opened = menu && tabs.includes('linux_fixture.json') && Boolean(canvas?.width);
    const zoom = document.getElementById('zoom');
    const zoomStyles = zoom && getComputedStyle(zoom);
    const zoomLabel = zoom?.selectedOptions[0]?.textContent.trim() || '';
    const zoomReadable = /^\d+(?:[.,]\d+)?\s*%$/.test(zoomLabel) && zoomStyles?.appearance === 'none' && zoomStyles?.color !== zoomStyles?.backgroundColor;
    if (!opened && performance.now() - started < 30000) return;
    clearInterval(timer);
    const report = {
      status: opened && zoomReadable && errors.length === 0 ? 'passed' : 'failed',
      menu, zoomLabel, zoomReadable, zoomAppearance: zoomStyles?.appearance, zoomText: zoomStyles?.color, zoomBackground: zoomStyles?.backgroundColor, tabs: tabs.slice(0, 400), canvas: [canvas?.width || 0, canvas?.height || 0], errors,
      scripts: [...document.scripts].filter(script => script.src).map(script => script.src.slice(-160)),
    };
    console.log('Bedrock UI Linux smoke: ' + JSON.stringify(report));
    try {
      await window.__TAURI__.core.invoke('studio', { name: 'reportLinuxSmoke', args: [report] });
    } catch (error) {
      console.error('Unable to write Linux smoke status:', error);
    }
  }, 300);
})();
