import { getState, setState, subscribe } from '../../core/store.js';
import { solve } from '../../core/api.js';
import { runSettings } from '../../core/settings.js';
import { validPairs } from '../../core/logic.js';
import { el, section, answerChips, scramble, num } from '../../widgets/widgets.js';
import './Compare.css';

const COLUMNS = [
  { id: 'random', name: 'Random Search', sub: 'Classical baseline' },
  { id: 'grover', name: "Grover's Search", sub: 'Quantum method' },
];

const algoCard = ({ id, name, sub }) => `
  <article class="algo" data-algo="${id}">
    <h3 class="algo-name">${name}</h3>
    <p class="algo-sub">${sub}</p>
    <div class="algo-out" aria-live="polite"></div>
  </article>`;

function resultHtml(r) {
  const meta = r.preview
    ? 'Preview · backend offline'
    : r.oracle_calls != null ? `${num(r.oracle_calls)} oracle calls` : `${num(r.checks)} checks`;
  return `${answerChips(r.lines)}<div class="ans-meta">${meta}</div>`;
}

async function fetchResult(algorithm) {
  const { preset, online } = getState();
  if (!online) return { lines: validPairs(preset)[0] ?? [], preview: true };
  return solve(preset, algorithm, runSettings(algorithm, preset));
}

export function Compare() {
  const settingsBtn = el('button', 'link-btn', '<span aria-hidden="true">⚙</span> Algorithms');
  settingsBtn.type = 'button';
  settingsBtn.setAttribute('aria-controls', 'drawer');
  settingsBtn.addEventListener('click', () => setState({ drawerOpen: !getState().drawerOpen }));

  const root = section('Compare', settingsBtn);
  const versus = el('div', 'versus', `
    ${algoCard(COLUMNS[0])}
    <button class="vs-btn" type="button"><span class="vs">VS</span><span class="vs-cap">Compare</span></button>
    ${algoCard(COLUMNS[1])}`);
  root.append(
    versus,
    el('p', 'validator', '<span class="validator-icon" aria-hidden="true">✓</span> Results checked against brute force'),
  );

  const vsBtn = versus.querySelector('.vs-btn');
  const out = (id) => versus.querySelector(`[data-algo="${id}"] .algo-out`);

  async function runColumn(id) {
    const stop = scramble(out(id));
    const minTime = new Promise((r) => setTimeout(r, 1400 + Math.random() * 900));
    try {
      const [result] = await Promise.all([fetchResult(id), minTime]);
      stop();
      out(id).innerHTML = resultHtml(result);
      return result;
    } catch (err) {
      stop();
      out(id).innerHTML = `<div class="ans-meta ans-error">Failed: ${err.message}</div>`;
      return null;
    }
  }

  async function compare() {
    if (getState().running) return;
    setState({ running: true });
    const preset = getState().preset;
    const [random, grover] = await Promise.all(COLUMNS.map((c) => runColumn(c.id)));
    setState({
      running: false,
      result: { preset, random, grover },
      ...(grover?.lines && { shownLines: new Set(grover.lines) }),
    });
  }

  const reset = () => COLUMNS.forEach((c) => (out(c.id).innerHTML = '<div class="ans-idle">Waiting…</div>'));

  vsBtn.addEventListener('click', compare);
  subscribe((s, patch) => {
    if ('preset' in patch) reset();
    if ('running' in patch) {
      vsBtn.disabled = s.running;
      vsBtn.classList.toggle('running', s.running);
    }
    if ('drawerOpen' in patch) settingsBtn.setAttribute('aria-expanded', String(s.drawerOpen));
  });

  settingsBtn.setAttribute('aria-expanded', 'false');
  reset();
  return root;
}
