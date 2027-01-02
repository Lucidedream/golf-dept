// Only the 3D view is throttled. The game clock, shot simulation and touch input keep running.
(() => {
  const G = globalThis.G;
  const presets = {
    auto: { name: 'Auto', hint: 'Adjusts detail to keep play smooth.', adaptive: true, effects: 2, step: 0 },
    saver: { name: 'Battery Saver', hint: 'Up to 30 fps. Less detail, no live reflections or glow.', effects: 0, step: 2, fps: 30 },
    balanced: { name: 'Balanced', hint: 'Softer detail with glow and blur, but no live reflections.', effects: 1, step: 1 },
    high: { name: 'High', hint: 'Full detail with live reflections, glow and blur.', effects: 2, step: 0 },
  };
  // iOS reports nominal, fair, serious and critical. Start cooling before frame times suffer.
  const cooling = [null, presets.saver, { effects: 0, step: 3, fps: 20 }, { effects: 0, step: 3, fps: 15 }];
  function graphicsMode(saved, legacy) {
    return Object.hasOwn(presets, saved) ? saved : legacy === 'off' ? 'saver' : 'auto';
  }
  function graphicsLimit(mode, heat) {
    return cooling[heat] || presets[mode];
  }
  Object.assign(G, { GRAPHICS: presets, graphicsMode, graphicsLimit });
})();
