import { getState, setState, subscribe } from '../../core/store.js';
import { getPreset, runGrover } from '../../core/api.js';
import { readSettings } from '../../core/settings.js';
import { validPairs, randomSearchTrials } from '../../core/logic.js';
import { el, section, answerChips, scramble, num, pct } from '../../widgets/widgets.js';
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
  if (r.sample) return '<div class="ans-meta">Sample mode · live Grover is not enabled on the backend yet</div>';
  let meta;
  if (r.preview) meta = 'Preview · backend offline';
  else if (r.iterations != null) meta = `${r.iterations} iterations · ${pct(r.success_rate)} success`;
  else meta = `${num(r.checks)} avg checks · ${num(r.runs)} trials`;
  return `${answerChips(r.lines)}<div class="ans-meta">${meta}</div>`;
}

// The most-measured valid pair, e.g. "1 + 5B" -> ['1', '5B'].
function topPair(counts, valid) {
  const best = valid.reduce((a, b) => ((counts[b] ?? 0) > (counts[a] ?? 0) ? b : a), valid[0]);
  return best && counts[best] > 0 ? best.split(' + ') : [];
}

async function fetchResult(algorithm) {
  const { preset, online } = getState();
  if (algorithm === 'random') {
    const { runs, seed } = readSettings('random');
    return randomSearchTrials(preset, runs, seed);
  }
  if (!online) return { lines: validPairs(preset)[0] ?? [], preview: true };

  const [run, details] = await Promise.all([runGrover(preset, readSettings('grover').shots), getPreset(preset)]);
  return {
    lines: topPair(run.counts, run.valid_pairs),
    iterations: run.iterations,
    success_rate: run.success_rate,
    success_rate_noisy: details.results.grover_noisy_success_rate,
    shots: run.shots,
    sample: run.sample,
  };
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
    const lines = grover?.lines?.length ? grover.lines : random?.lines ?? [];
    setState({
      running: false,
      result: { preset, random, grover, lines },
      ...(lines.length && { shownLines: new Set(lines) }),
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
