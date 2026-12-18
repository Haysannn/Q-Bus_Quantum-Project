import { LINE_COLORS } from '../data/busLines.js';

export function el(tag, className, html = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.innerHTML = html;
  return node;
}

export function section(title, action) {
  const root = el('section', 'panel-section');
  const head = el('div', 'section-head', `<h2 class="section-label">${title}</h2>`);
  if (action) head.append(action);
  root.append(head);
  return root;
}

export const answerChips = (lines) =>
  `<div class="ans">${lines
    .map((l) => `<span class="ans-line" style="--line-color:${LINE_COLORS[l]}">${l}</span>`)
    .join('<span class="ans-plus">+</span>')}</div>`;

export const lineToggle = (line, on) => `
  <button class="line-chip ${on ? 'on' : ''}" data-line="${line}" style="--line-color:${LINE_COLORS[line]}" aria-pressed="${on}">
    <span class="line-swatch"></span>${line}
  </button>`;

export const fixedList = (rows) =>
  `<dl class="fixed">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;

export const numberField = ({ algo, key, label, value, min, max, help }) => `
  <label class="field">
    <span class="field-label">${label}</span>
    <input type="number" data-algo="${algo}" data-key="${key}" min="${min}" max="${max}" step="1" value="${value}">
    ${help ? `<span class="field-help">${help}</span>` : ''}
  </label>`;

export const selectField = ({ algo, key, label, value, options, help }) => `
  <label class="field">
    <span class="field-label">${label}</span>
    <select data-algo="${algo}" data-key="${key}">
      ${options.map(([v, text]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${text}</option>`).join('')}
    </select>
    ${help ? `<span class="field-help">${help}</span>` : ''}
  </label>`;

export const pct = (x, digits = 0) => (x == null ? '–' : `${(x * 100).toFixed(digits)}%`);

export const num = (x) =>
  x == null ? '–' : Number(x).toLocaleString(undefined, { maximumFractionDigits: 1 });

export const clock = () =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const GLYPHS = '01|01⟩ψ01∑⊗01H01X01';
const ROWS = 4;

function randomRow(len) {
  let s = '';
  for (let i = 0; i < len; i++) s += Math.random() < 0.75 ? (Math.random() < 0.5 ? '0' : '1') : GLYPHS[(Math.random() * GLYPHS.length) | 0];
  return s;
}

// Fills `target` with flickering binary until the returned stop() is called.
export function scramble(target) {
  const pre = document.createElement('pre');
  pre.className = 'scramble';
  target.replaceChildren(pre);
  const cols = Math.max(8, Math.floor(target.clientWidth / 7.2));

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
