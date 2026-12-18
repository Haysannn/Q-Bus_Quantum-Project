import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';
import { PRESETS, BUS_LINES } from './data.js';
import { scramble } from './scramble.js';
import { initSettings, getSettings, setPreset, validPairs } from './settings.js';
import busLinesUrl from './data/bus_lines.geojson?url';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
const SERVICE_RADIUS_M = 400;
const TRANSFER_GAP_M = 150;
const MAX_TRANSFERS = 3;

const state = { preset: '0', online: false, shownLines: new Set(), running: false };
const $ = (id) => document.getElementById(id);
const LINE_COLORS = Object.fromEntries(BUS_LINES);
const ACCENT = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();

// ---- Map ----
const map = L.map('map', { zoomControl: false, zoomSnap: 0.25 }).setView([11.5645, 104.91], 13);
L.control.zoom({ position: 'topright' }).addTo(map);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors',
  maxZoom: 19,
}).addTo(map);

map.createPane('radius').style.zIndex = 350;
const routeLayers = {};
const allStops = [];
const radiusLayer = L.layerGroup().addTo(map);
const transferLayer = L.layerGroup().addTo(map);
const markers = L.layerGroup().addTo(map);

async function loadBusLines() {
  const { features } = await (await fetch(busLinesUrl)).json();
  for (const [line] of BUS_LINES) routeLayers[line] = L.layerGroup();

  for (const f of features) {
    const { kind, line, name } = f.properties;
    const color = LINE_COLORS[line];
    if (!color) continue;
    if (kind === 'route') {
      const latlngs = f.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
      routeLayers[line]
        .addLayer(L.polyline(latlngs, { color: '#fff', weight: 6, opacity: 0.8, interactive: false }))
        .addLayer(L.polyline(latlngs, { color, weight: 3.5, opacity: 0.9, interactive: false }));
    } else {
      const [lon, lat] = f.geometry.coordinates;
      allStops.push({ line, name: name.replace(/\\+/g, ' / '), latlng: L.latLng(lat, lon) });
    }
  }
  syncLines();
}

function syncLines() {
  for (const [line, group] of Object.entries(routeLayers)) {
    state.shownLines.has(line) ? group.addTo(map) : group.remove();
  }
  renderLineLegend();
}

// ---- Place pins ----
const PIN_W = 20, PIN_H = 30;
const pin = L.divIcon({
  className: 'pin',
  iconSize: [PIN_W, PIN_H],
  iconAnchor: [PIN_W / 2, PIN_H],
  html: `
    <span class="pin-shadow"></span>
    <svg class="pin-svg" viewBox="0 0 20 30" width="${PIN_W}" height="${PIN_H}" aria-hidden="true">
      <line class="pin-needle" x1="10" y1="15" x2="10" y2="29.5"/>
      <circle class="pin-head" cx="10" cy="8" r="7"/>
      <circle class="pin-shine" cx="7.6" cy="5.6" r="2.2"/>
    </svg>`,
});

function drawPlaces() {
  markers.clearLayers();
  radiusLayer.clearLayers();
  for (const [name, lat, lon] of PRESETS[state.preset]) {
    L.circle([lat, lon], {
      pane: 'radius', radius: SERVICE_RADIUS_M, interactive: false,
      color: ACCENT, weight: 2, dashArray: '6 5', fillColor: ACCENT, fillOpacity: 0.16,
    }).addTo(radiusLayer);
    L.marker([lat, lon], { icon: pin, riseOnHover: true, alt: name, zIndexOffset: 1000 })
      .bindTooltip(name, { direction: 'top', offset: [0, -PIN_H - 4], className: 'q-tip q-tip-pop' })
      .addTo(markers);
  }
  fitPlaces(true);
}

const stackedLayout = window.matchMedia('(max-width: 860px)');

function fitPlaces(animate = false) {
  const bounds = L.latLngBounds(
    PRESETS[state.preset].map(([, lat, lon]) => L.latLng(lat, lon).toBounds(SERVICE_RADIUS_M * 2)),
  );
  transferLayer.eachLayer((m) => bounds.extend(m.getLatLng()));
  const pad = Math.min(transferLayer.getLayers().length ? 70 : 40, map.getSize().y / 8);
  const side = stackedLayout.matches ? 0 : document.querySelector('.sidebar').offsetWidth;
  const opts = { paddingTopLeft: [pad + side, pad], paddingBottomRight: [pad, pad] };
  animate ? map.flyToBounds(bounds, { ...opts, duration: 0.8 }) : map.fitBounds(bounds, opts);
}

let refitTimer;
new ResizeObserver(() => {
  map.invalidateSize();
  clearTimeout(refitTimer);
  refitTimer = setTimeout(() => fitPlaces(), 200);
}).observe(document.querySelector('.map-wrap'));

// ---- Transfer points ----
const transferIcon = L.divIcon({ className: 'transfer', iconSize: [22, 22], html: '<span>⇄</span>' });

// Closest stop pairs between two answer lines, at most one per neighbourhood.
function findTransfers(lines) {
  const found = [];
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const a = allStops.filter((s) => s.line === lines[i]);
      const b = allStops.filter((s) => s.line === lines[j]);
      for (const sa of a) {
        for (const sb of b) {
          const gap = sa.latlng.distanceTo(sb.latlng);
          if (gap <= TRANSFER_GAP_M) found.push({ sa, sb, gap });
        }
      }
    }
  }
  found.sort((x, y) => x.gap - y.gap);
  const picked = [];
  for (const t of found) {
    if (picked.length === MAX_TRANSFERS) break;
    if (picked.every((p) => p.sa.latlng.distanceTo(t.sa.latlng) > 500)) picked.push(t);
  }
  return picked;
}

function drawTransfers(lines) {
  transferLayer.clearLayers();
  for (const { sa, sb, gap } of findTransfers(lines)) {
    const at = L.latLng((sa.latlng.lat + sb.latlng.lat) / 2, (sa.latlng.lng + sb.latlng.lng) / 2);
    const walk = gap < 20 ? 'same stop' : `${Math.round(gap)} m walk`;
    L.marker(at, { icon: transferIcon, zIndexOffset: 500 })
      .bindTooltip(`Change Line ${sa.line} ⇄ ${sb.line} · ${sa.name} · ${walk}`, { direction: 'top', offset: [0, -12], className: 'q-tip' })
      .addTo(transferLayer);
  }
}

// ---- Compare ----
async function solve(algorithm) {
  if (!state.online) return { lines: validPairs(state.preset)[0] ?? [], preview: true };
  const res = await fetch(`${API_URL}/solve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preset: state.preset, algorithm, settings: getSettings(algorithm) }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function resultHtml(r) {
  const chips = r.lines
    .map((l) => `<span class="ans-line" style="--line-color:${LINE_COLORS[l]}">${l}</span>`)
    .join('<span class="ans-plus">+</span>');
  const meta = r.preview
    ? 'Preview · backend offline'
    : r.oracle_calls != null ? `${num(r.oracle_calls)} oracle calls` : `${num(r.checks)} checks`;
  return `<div class="ans">${chips}</div><div class="ans-meta">${meta}</div>`;
}

async function runColumn(id, algorithm) {
  const out = $(id).querySelector('.algo-out');
  const stop = scramble(out);
  const minTime = new Promise((r) => setTimeout(r, 1400 + Math.random() * 900));
  try {
    const [result] = await Promise.all([solve(algorithm), minTime]);
    stop();
    out.innerHTML = resultHtml(result);
    return result;
  } catch (err) {
    stop();
    out.innerHTML = `<div class="ans-meta ans-error">Failed: ${err.message}</div>`;
    return null;
  }
}

async function compare() {
  if (state.running) return;
  state.running = true;
  $('compare-btn').classList.add('running');
  $('compare-btn').disabled = true;

  const [random, grover] = await Promise.all([runColumn('algo-random', 'random'), runColumn('algo-grover', 'grover')]);
  if (random && grover && !grover.preview) logResult(state.preset, random, grover);
  if (grover?.lines) {
    state.shownLines = new Set(grover.lines);
    syncLines();
    drawTransfers(grover.lines);
    fitPlaces(true);
  }

  state.running = false;
  $('compare-btn').classList.remove('running');
  $('compare-btn').disabled = false;
}

function resetResults() {
  for (const id of ['algo-random', 'algo-grover']) {
    $(id).querySelector('.algo-out').innerHTML = '<div class="ans-idle">Waiting…</div>';
  }
  transferLayer.clearLayers();
}

// ---- Results log ----
function isValid(preset, lines) {
  return validPairs(preset).some(([a, b]) => lines.length === 2 && lines.includes(a) && lines.includes(b));
}

const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`);
const num = (x) => (x == null ? '–' : Number(x).toLocaleString(undefined, { maximumFractionDigits: 1 }));

function logResult(preset, random, grover) {
  const mark = (r) => (isValid(preset, r.lines) ? '<span class="log-ok">✓</span>' : '<span class="log-bad">✗</span>');
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const entry = document.createElement('article');
  entry.className = 'log-entry';
  entry.innerHTML = `
    <div class="log-head"><strong>Dataset ${preset}</strong><span>${time}</span></div>
    <table class="log-table">
      <tr><th></th><th>Random</th><th>Grover</th></tr>
      <tr><td>Answer</td><td>${random.lines.join(' + ')} ${mark(random)}</td><td>${grover.lines.join(' + ')} ${mark(grover)}</td></tr>
      <tr><td>Checks</td><td>${num(random.checks)}</td><td>${num(grover.oracle_calls)} oracle calls</td></tr>
      <tr><td>Success</td><td>${pct(random.success_rate)}</td><td>${pct(grover.success_rate)}</td></tr>
      <tr><td>With noise</td><td>–</td><td>${pct(grover.success_rate_noisy)}</td></tr>
    </table>`;
  $('log').querySelector('.log-empty')?.remove();
  $('log').prepend(entry);
}

// ---- Sidebar ----
function renderPresets() {
  $('preset-list').innerHTML = Object.keys(PRESETS)
    .map((k) => `<button class="btn chip ${k === state.preset ? 'active' : ''}" data-k="${k}">${k}</button>`)
    .join('');
}

function renderLineLegend() {
  $('line-list').innerHTML = BUS_LINES.map(([line, color]) => {
    const on = state.shownLines.has(line);
    return `<button class="line-chip ${on ? 'on' : ''}" data-line="${line}" style="--line-color:${color}"
      aria-pressed="${on}"><span class="line-swatch"></span>${line}</button>`;
  }).join('');
}

function renderInfo() {
  $('info-preset').textContent = state.preset;
  $('info-places').textContent = PRESETS[state.preset].map((p) => p[0]).join(', ');
}

$('preset-list').addEventListener('click', (e) => {
  const k = e.target.closest('.chip')?.dataset.k;
  if (!k || state.running) return;
  state.preset = k;
  state.shownLines.clear();
  syncLines();
  renderPresets();
  renderInfo();
  resetResults();
  setPreset(k);
  drawPlaces();
});

$('line-list').addEventListener('click', (e) => {
  const line = e.target.closest('.line-chip')?.dataset.line;
  if (!line) return;
  state.shownLines.has(line) ? state.shownLines.delete(line) : state.shownLines.add(line);
  syncLines();
});

$('compare-btn').addEventListener('click', compare);

// ---- Info panel ----
function setInfoCollapsed(collapsed) {
  $('info-card').classList.toggle('collapsed', collapsed);
  $('info-toggle').setAttribute('aria-expanded', String(!collapsed));
}
$('info-toggle').addEventListener('click', () =>
  setInfoCollapsed(!$('info-card').classList.contains('collapsed')),
);
const smallScreen = window.matchMedia('(max-width: 860px), (max-height: 560px)');
setInfoCollapsed(smallScreen.matches);
smallScreen.addEventListener('change', (e) => setInfoCollapsed(e.matches));

// ---- Backend status ----
async function checkBackend() {
  try {
    const res = await fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(3000) });
    state.online = res.ok;
  } catch {
    state.online = false;
  }
  $('status-pill').dataset.state = state.online ? 'online' : 'offline';
  $('status-text').textContent = state.online ? 'Online' : 'Offline';
}

initSettings();
renderPresets();
renderLineLegend();
renderInfo();
resetResults();
loadBusLines();
drawPlaces();
checkBackend();
setInterval(checkBackend, 10000);
