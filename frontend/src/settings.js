import { SERVES, BUS_LINES } from './data.js';

const STORAGE_KEY = 'qbus-settings';
const ANSWER_STATES = 64;
const MAX_ITERATIONS = 5;
const DEFAULTS = {
  grover: { iterMode: 'auto', iterations: 2, shots: 1024, seed: 42 },
  random: { runs: 1000, seed: 42 },
};

let settings = load();
let preset = '0';
let activeTab = 'grover';
const $ = (id) => document.getElementById(id);

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
    return {
      grover: { ...DEFAULTS.grover, ...saved.grover },
      random: { ...DEFAULTS.random, ...saved.random },
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));

export function validPairs(p) {
  const places = Object.values(SERVES[p]);
  const lines = BUS_LINES.map(([l]) => l);
  const pairs = [];
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      if (places.every((ls) => ls.has(lines[i]) || ls.has(lines[j]))) pairs.push([lines[i], lines[j]]);
    }
  }
  return pairs;
}

// The oracle marks both orders of each valid pair: M = 2 × pairs, out of 64 states.
export function groverTheory(p) {
  const marked = validPairs(p).length * 2;
  const theta = Math.asin(Math.sqrt(marked / ANSWER_STATES));
  const rate = (r) => Math.sin((2 * r + 1) * theta) ** 2;
  let best = 0;
  for (let r = 1; r <= MAX_ITERATIONS; r++) if (rate(r) > rate(best)) best = r;
  return { marked, best, rate };
}

export function getSettings(algorithm) {
  if (algorithm !== 'grover') return { ...settings[algorithm] };
  const g = settings.grover;
  const iterations = g.iterMode === 'auto' ? groverTheory(preset).best : g.iterations;
  return { iterations, shots: g.shots, seed: g.seed };
}

const pct = (x) => `${(x * 100).toFixed(1)}%`;
const fixed = (rows) =>
  `<dl class="fixed">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
const numberField = (algo, key, label, min, max, help) => `
  <label class="field">
    <span class="field-label">${label}</span>
    <input type="number" data-algo="${algo}" data-key="${key}" min="${min}" max="${max}" step="1" value="${settings[algo][key]}">
    ${help ? `<span class="field-help">${help}</span>` : ''}
  </label>`;

function groverPanel() {
  const { marked, best, rate } = groverTheory(preset);
  const g = settings.grover;
  const r = g.iterMode === 'auto' ? best : g.iterations;
  return `
    <p class="desc">Puts all 64 ordered pairs of line codes into superposition, then repeats an oracle that flips the
      phase of valid pairs and a diffuser that amplifies them. Measuring returns a valid pair with high probability.</p>
    <h3 class="sub">Fixed configuration</h3>
    ${fixed([
      ['Search space', '64 states · 6 answer qubits (two 3-bit line codes)'],
      ['Oracle', 'Phase oracle built from the line table; marks distinct pairs that serve every place'],
      ['Circuit', '12 qubits (6 answer + 6 work)'],
      ['Simulator', 'Qiskit Aer'],
      ['Noise', 'Run with and without noise; both rates are logged'],
    ])}
    <h3 class="sub">Settings</h3>
    <label class="field">
      <span class="field-label">Iterations</span>
      <select data-algo="grover" data-key="iterMode">
        <option value="auto" ${g.iterMode === 'auto' ? 'selected' : ''}>Automatic (optimal)</option>
        <option value="manual" ${g.iterMode === 'manual' ? 'selected' : ''}>Manual (0–${MAX_ITERATIONS})</option>
      </select>
      <span class="field-help">Dataset ${preset}: ${marked} of 64 states are marked, so the best count is
        <strong>${best}</strong>.</span>
    </label>
    ${g.iterMode === 'manual' ? numberField('grover', 'iterations', 'Manual iterations', 0, MAX_ITERATIONS) : ''}
    <p class="theory">Theoretical success with ${r} iteration${r === 1 ? '' : 's'}: <strong>${pct(rate(r))}</strong>
      <span>sin²((2r+1)θ), sin²θ = M/64</span></p>
    ${numberField('grover', 'shots', 'Shots', 16, 20000, 'Measurements per run.')}
    ${numberField('grover', 'seed', 'Seed', 0, 2147483647, 'Same seed and settings give the same measurements.')}`;
}

function randomPanel() {
  const pairs = validPairs(preset).length;
  return `
    <p class="desc">Shuffles the 28 unordered pairs of lines and checks them one by one until a pair serves every
      place. Repeated over many trials to get the average number of checks.</p>
    <h3 class="sub">Fixed configuration</h3>
    ${fixed([
      ['Search space', '28 unordered pairs of 8 lines'],
      ['Stops at', 'The first valid pair'],
      ['Valid pairs', `${pairs} for dataset ${preset}`],
    ])}
    <h3 class="sub">Settings</h3>
    ${numberField('random', 'runs', 'Trials', 1, 100000, 'Runs averaged into the check count and success rate.')}
    ${numberField('random', 'seed', 'Seed', 0, 2147483647, 'Same seed gives the same shuffle order.')}`;
}

function brutePanel() {
  const pairs = validPairs(preset);
  return `
    <p class="desc">Checks all 28 pairs in order and keeps every pair that serves all places. It is not one of the
      compared methods: it supplies the correct answers that both results are checked against.</p>
    <h3 class="sub">Fixed configuration</h3>
    ${fixed([
      ['Search space', '28 unordered pairs of 8 lines'],
      ['Checks', 'Always 28'],
      ['Valid pairs', pairs.length ? pairs.map((p) => p.join(' + ')).join(', ') : 'None'],
    ])}
    <p class="field-help">No settings.</p>`;
}

const PANELS = { grover: groverPanel, random: randomPanel, brute: brutePanel };

function render() {
  for (const tab of document.querySelectorAll('.drawer-tab')) {
    tab.setAttribute('aria-selected', String(tab.dataset.tab === activeTab));
  }
  $('drawer-body').innerHTML = PANELS[activeTab]();
}

export function setPreset(p) {
  preset = p;
  if (!$('drawer').hidden) render();
}

export function initSettings() {
  const drawer = $('drawer');
  const open = (show) => {
    drawer.hidden = !show;
    $('settings-btn').setAttribute('aria-expanded', String(show));
    if (show) render();
  };

  $('settings-btn').addEventListener('click', () => open(drawer.hidden));
  $('drawer-close').addEventListener('click', () => open(false));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && !drawer.hidden && open(false));

  $('drawer-tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('.drawer-tab')?.dataset.tab;
    if (!tab) return;
    activeTab = tab;
    render();
  });

  $('drawer-body').addEventListener('change', (e) => {
    const { algo, key } = e.target.dataset;
    if (!algo) return;
    if (e.target.type === 'number') {
      const min = +e.target.min, max = +e.target.max;
      const v = Math.round(+e.target.value);
      settings[algo][key] = Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : DEFAULTS[algo][key];
    } else {
      settings[algo][key] = e.target.value;
    }
    save();
    render();
  });

  $('drawer-reset').addEventListener('click', () => {
    settings = structuredClone(DEFAULTS);
    save();
    render();
  });
}
