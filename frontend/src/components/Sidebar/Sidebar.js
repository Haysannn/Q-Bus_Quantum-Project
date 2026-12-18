import { PRESET_KEYS } from '../../data/presets.js';
import { BUS_LINES } from '../../data/busLines.js';
import { getState, setState, subscribe } from '../../core/store.js';
import { isValidAnswer } from '../../core/logic.js';
import { el, section, lineToggle, pct, num, clock } from '../../widgets/widgets.js';
import './Sidebar.css';

export function Brand() {
  return el('header', 'brand', `
    <h1 class="wordmark" aria-label="Q-BUS">
      <span class="wm-q">Q</span><span class="wm-dash" aria-hidden="true"></span><span>BUS</span>
    </h1>
    <p class="brand-sub">Quantum Computing Project</p>`);
}

export function PresetPicker() {
  const root = section('Dataset');
  const row = el('div', 'chip-row');
  root.append(row);

  const render = () => {
    const { preset } = getState();
    row.innerHTML = PRESET_KEYS.map(
      (k) => `<button class="btn chip ${k === preset ? 'active' : ''}" data-k="${k}" aria-pressed="${k === preset}">${k}</button>`,
    ).join('');
  };

  row.addEventListener('click', (e) => {
    const k = e.target.closest('.chip')?.dataset.k;
    if (!k || getState().running) return;
    setState({ preset: k, shownLines: new Set(), result: null });
  });

  subscribe((_, patch) => 'preset' in patch && render());
  render();
  return root;
}

export function LineLegend() {
  const root = section('Bus lines');
  const grid = el('div', 'line-grid');
  root.append(grid);

  const render = () => {
    const { shownLines } = getState();
    grid.innerHTML = BUS_LINES.map(([line]) => lineToggle(line, shownLines.has(line))).join('');
  };

  grid.addEventListener('click', (e) => {
    const line = e.target.closest('.line-chip')?.dataset.line;
    if (!line) return;
    const shownLines = new Set(getState().shownLines);
    shownLines.has(line) ? shownLines.delete(line) : shownLines.add(line);
    setState({ shownLines });
  });

  subscribe((_, patch) => 'shownLines' in patch && render());
  render();
  return root;
}

const mark = (preset, r) =>
  isValidAnswer(preset, r.lines) ? '<span class="log-ok">✓</span>' : '<span class="log-bad">✗</span>';

const answer = (preset, r) => (r.lines.length ? `${r.lines.join(' + ')} ${mark(preset, r)}` : '–');

const logEntry = ({ preset, random, grover }) =>
  el('article', 'log-entry', `
    <div class="log-head"><strong>Dataset ${preset}</strong><span>${clock()}</span></div>
    <table class="log-table">
      <tr><th></th><th>Random</th><th>Grover</th></tr>
      <tr><td>Answer</td><td>${answer(preset, random)}</td><td>${answer(preset, grover)}</td></tr>
      <tr><td>Checks</td><td>${num(random.checks)} avg</td><td>${grover.sample ? '–' : `${num(grover.iterations)} iterations`}</td></tr>
      <tr><td>Success</td><td>${pct(random.success_rate)}</td><td>${grover.sample ? 'sample' : pct(grover.success_rate)}</td></tr>
      <tr><td>With noise</td><td>–</td><td>${pct(grover.success_rate_noisy)}</td></tr>
    </table>`);

export function ResultsLog() {
  const root = section('Results log');
  const log = el('div', 'log', '<p class="log-empty">Results appear here once the backend is online.</p>');
  log.setAttribute('aria-live', 'polite');
  root.append(log);

  subscribe(({ result }, patch) => {
    if (!('result' in patch) || !result?.random || !result?.grover || result.grover.preview) return;
    log.querySelector('.log-empty')?.remove();
    log.prepend(logEntry(result));
  });

  return root;
}
