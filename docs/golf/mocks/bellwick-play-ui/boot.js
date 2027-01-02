// Runs before the game. Saves go to memory only, so the mock never touches a real course.
(() => {
  const kept = {};
  Object.defineProperty(window, 'localStorage', { value: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v); }, removeItem: (k) => { delete kept[k]; } } });
  // The page around this one says which size and scene to show: "up tee new"
  const [size = 'wide', scene = 'tee', ui = 'new'] = (window.name || '').split(' '), root = document.documentElement;
  globalThis.MOCK = { size, scene, ui };
  if (size !== 'wide') document.querySelector('#phone').media = 'all';
  const clear = { up: [59, 0, 34, 0], side: [0, 59, 21, 59] }[size];
  if (clear) ['top', 'right', 'bottom', 'left'].forEach((k, i) => root.style.setProperty(`--${k}`, `${clear[i]}px`));
})();
