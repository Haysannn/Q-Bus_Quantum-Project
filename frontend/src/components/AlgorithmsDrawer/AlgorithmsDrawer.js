import { getState, setState, subscribe } from '../../core/store.js';
import { DEFAULTS, readSettings, updateSetting, resetSettings } from '../../core/settings.js';
import { validPairs, groverTheory } from '../../core/logic.js';
import { GROVER_SHOTS } from '../../core/config.js';
import { el, fixedList, numberField, selectField, pct } from '../../widgets/widgets.js';
import './AlgorithmsDrawer.css';

const SEED_MAX = 2147483647;

function grover(preset) {
  const { marked, best, rate } = groverTheory(preset);
  const { shots } = readSettings('grover');
  return `
    <p class="desc">Puts all 64 ordered pairs of line codes into superposition, then repeats an oracle that flips the
      phase of valid pairs and a diffuser that amplifies them. Measuring returns a valid pair with high probability.</p>
    <h3 class="sub">Fixed configuration</h3>
    ${fixedList([
      ['Search space', '64 states · 6 answer qubits (two 3-bit line codes)'],
      ['Oracle', 'Phase oracle built from the line table; marks distinct pairs that serve every place'],
      ['Iterations', `Optimal count, set by the backend: <strong>${best}</strong> for dataset ${preset} (${marked} of 64 marked)`],
      ['Seed', 'New random seed each run, set by the backend'],
      ['Simulator', 'Qiskit Aer, ideal (no noise)'],
      ['Noise', 'Noisy success rate comes from the saved notebook results'],
    ])}
    <p class="theory">Theoretical success with ${best} iteration${best === 1 ? '' : 's'}: <strong>${pct(rate(best), 1)}</strong>
      <span>sin²((2r+1)θ), sin²θ = M/64</span></p>
    <h3 class="sub">Settings</h3>
    ${selectField({
      algo: 'grover', key: 'shots', label: 'Shots', value: String(shots),
      options: GROVER_SHOTS.map((n) => [String(n), n.toLocaleString()]),
      help: 'Measurements per run. The backend accepts 256, 1,024 or 2,048.',
    })}`;
}

function random(preset) {
  const s = readSettings('random');
  return `
    <p class="desc">Shuffles the 28 unordered pairs of lines and checks them one by one until a pair serves every
      place. Repeated over many trials to get the average number of checks.</p>
    <h3 class="sub">Fixed configuration</h3>
    ${fixedList([
      ['Search space', '28 unordered pairs of 8 lines'],
      ['Stops at', 'The first valid pair'],
      ['Valid pairs', `${validPairs(preset).length} for dataset ${preset}`],
      ['Runs in', 'The browser, using the same steps as backend random_search.py'],
    ])}
    <h3 class="sub">Settings</h3>
    ${numberField({ algo: 'random', key: 'runs', label: 'Trials', value: s.runs, min: 1, max: 100000, help: 'Runs averaged into the check count and success rate.' })}
    ${numberField({ algo: 'random', key: 'seed', label: 'Seed', value: s.seed, min: 0, max: SEED_MAX, help: 'Same seed gives the same shuffle order.' })}`;
}

function brute(preset) {
  const pairs = validPairs(preset);
  return `
    <p class="desc">Checks all 28 pairs in order and keeps every pair that serves all places. It is not one of the
      compared methods: it supplies the correct answers that both results are checked against.</p>
    <h3 class="sub">Fixed configuration</h3>
    ${fixedList([
      ['Search space', '28 unordered pairs of 8 lines'],
      ['Checks', 'Always 28'],
      ['Valid pairs', pairs.length ? pairs.map((p) => p.join(' + ')).join(', ') : 'None'],
    ])}
    <p class="field-help">No settings.</p>`;
}

const TABS = [
  { id: 'grover', label: "Grover's Search", render: grover },
  { id: 'random', label: 'Random Search', render: random },
  { id: 'brute', label: 'Brute Force', render: brute },
];

export function AlgorithmsDrawer() {
  let activeTab = TABS[0].id;

  const root = el('aside', 'drawer', `
    <header class="drawer-head">
      <h2>Algorithms</h2>
      <button class="drawer-close" type="button" aria-label="Close">×</button>
    </header>
    <div class="drawer-tabs" role="tablist">
      ${TABS.map((t) => `<button class="drawer-tab" role="tab" data-tab="${t.id}">${t.label}</button>`).join('')}
    </div>
    <div class="drawer-body"></div>
    <footer class="drawer-foot">
      <button class="link-btn drawer-reset" type="button">Reset to defaults</button>
    </footer>`);
  root.id = 'drawer';
  root.hidden = true;
  root.setAttribute('aria-label', 'Algorithm details and settings');

  const body = root.querySelector('.drawer-body');
  const close = () => setState({ drawerOpen: false });

  const render = () => {
    for (const tab of root.querySelectorAll('.drawer-tab')) {
      tab.setAttribute('aria-selected', String(tab.dataset.tab === activeTab));
    }
    body.innerHTML = TABS.find((t) => t.id === activeTab).render(getState().preset);
  };

  root.querySelector('.drawer-close').addEventListener('click', close);
  root.querySelector('.drawer-reset').addEventListener('click', () => {
    resetSettings();
    render();
  });
  root.querySelector('.drawer-tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('.drawer-tab')?.dataset.tab;
    if (!tab) return;
    activeTab = tab;
    render();
  });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && getState().drawerOpen && close());

  body.addEventListener('change', (e) => {
    const { algo, key } = e.target.dataset;
    if (!algo) return;
    let value = e.target.value;
    if (key === 'shots') value = +value;
    if (e.target.type === 'number') {
      const v = Math.round(+value);
      value = Number.isFinite(v) ? Math.min(+e.target.max, Math.max(+e.target.min, v)) : DEFAULTS[algo][key];
    }
    updateSetting(algo, key, value);
    render();
  });

  subscribe((s, patch) => {
    if ('drawerOpen' in patch) root.hidden = !s.drawerOpen;
    if (s.drawerOpen && ('drawerOpen' in patch || 'preset' in patch)) render();
  });

  return root;
}
