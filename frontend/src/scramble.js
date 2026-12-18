const GLYPHS = '01|01⟩ψ01∑⊗01H01X01';
const ROWS = 4;

function randomRow(len) {
  let s = '';
  for (let i = 0; i < len; i++) s += Math.random() < 0.75 ? (Math.random() < 0.5 ? '0' : '1') : GLYPHS[(Math.random() * GLYPHS.length) | 0];
  return s;
}

// Fills `el` with flickering binary until the returned stop() is called.
export function scramble(el) {
  const pre = document.createElement('pre');
  pre.className = 'scramble';
  el.replaceChildren(pre);
  const cols = Math.max(8, Math.floor(el.clientWidth / 7.2));

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    pre.textContent = 'Searching…';
    return () => {};
  }

  const tick = () => {
    pre.textContent = Array.from({ length: ROWS }, () => randomRow(cols)).join('\n');
  };
  tick();
  const timer = setInterval(tick, 55);
  return () => clearInterval(timer);
}
