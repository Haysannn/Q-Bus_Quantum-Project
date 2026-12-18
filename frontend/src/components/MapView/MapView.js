import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { PRESETS } from '../../data/presets.js';
import { LINE_COLORS, loadNetwork } from '../../data/busLines.js';
import { getState, subscribe } from '../../core/store.js';
import { SERVICE_RADIUS_M, STACKED_LAYOUT, COMPACT_SCREEN } from '../../core/config.js';
import { findTransfers } from '../../core/logic.js';
import { el } from '../../widgets/widgets.js';
import './MapView.css';

const PIN_W = 20;
const PIN_H = 30;

const pinIcon = L.divIcon({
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

const transferIcon = L.divIcon({ className: 'transfer', iconSize: [22, 22], html: '<span>⇄</span>' });

// ---- Layers ----
function createRoutesLayer(map) {
  const groups = {};
  let shown = new Set();
  const sync = () => {
    for (const [line, group] of Object.entries(groups)) shown.has(line) ? group.addTo(map) : group.remove();
  };

  loadNetwork().then(({ routes }) => {
    for (const { line, latlngs } of routes) {
      groups[line] ??= L.layerGroup();
      groups[line]
        .addLayer(L.polyline(latlngs, { color: '#fff', weight: 6, opacity: 0.8, interactive: false }))
        .addLayer(L.polyline(latlngs, { color: LINE_COLORS[line], weight: 3.5, opacity: 0.9, interactive: false }));
    }
    sync();
  });

  return {
    show(lines) {
      shown = lines;
      sync();
    },
  };
}

function createPlacesLayer(map) {
  map.createPane('radius').style.zIndex = 350;
  const radius = L.layerGroup().addTo(map);
  const pins = L.layerGroup().addTo(map);

  return {
    draw(places) {
      radius.clearLayers();
      pins.clearLayers();
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      for (const [name, lat, lon] of places) {
        L.circle([lat, lon], {
          pane: 'radius', radius: SERVICE_RADIUS_M, interactive: false,
          color: accent, weight: 2, dashArray: '6 5', fillColor: accent, fillOpacity: 0.16,
        }).addTo(radius);
        L.marker([lat, lon], { icon: pinIcon, riseOnHover: true, alt: name, zIndexOffset: 1000 })
          .bindTooltip(name, { direction: 'top', offset: [0, -PIN_H - 4], className: 'q-tip q-tip-pop' })
          .addTo(pins);
      }
    },
  };
}

function createTransfersLayer(map) {
  const layer = L.layerGroup().addTo(map);

  return {
    clear: () => layer.clearLayers(),
    points: () => layer.getLayers().map((m) => m.getLatLng()),
    async draw(lines) {
      const { stops } = await loadNetwork();
      layer.clearLayers();
      for (const t of findTransfers(stops, lines)) {
        const walk = t.gap < 20 ? 'same stop' : `${Math.round(t.gap)} m walk`;
        L.marker([t.lat, t.lon], { icon: transferIcon, zIndexOffset: 500 })
          .bindTooltip(`Change Line ${t.from} ⇄ ${t.to} · ${t.name} · ${walk}`, { direction: 'top', offset: [0, -12], className: 'q-tip' })
          .addTo(layer);
      }
    },
  };
}

// ---- Overlays ----
function InfoCard() {
  const root = el('div', 'info-card', `
    <button class="info-head" type="button" aria-expanded="true">
      <span>Current scenario</span>
      <span class="chev" aria-hidden="true">▾</span>
    </button>
    <dl class="info-body">
      <dt>Dataset</dt><dd data-field="preset"></dd>
      <dt>Places</dt><dd data-field="places"></dd>
      <dt>Radius</dt><dd>${SERVICE_RADIUS_M} m to the nearest stop</dd>
    </dl>`);

  const toggle = root.querySelector('.info-head');
  const setCollapsed = (collapsed) => {
    root.classList.toggle('collapsed', collapsed);
    toggle.setAttribute('aria-expanded', String(!collapsed));
  };
  toggle.addEventListener('click', () => setCollapsed(!root.classList.contains('collapsed')));

  const compact = window.matchMedia(COMPACT_SCREEN);
  compact.addEventListener('change', (e) => setCollapsed(e.matches));
  setCollapsed(compact.matches);

  const render = () => {
    const { preset } = getState();
    root.querySelector('[data-field="preset"]').textContent = preset;
    root.querySelector('[data-field="places"]').textContent = PRESETS[preset].map((p) => p[0]).join(', ');
  };

  subscribe((_, patch) => 'preset' in patch && render());
  render();
  return root;
}

function StatusPill() {
  const root = el('div', 'status-pill', '<span class="status-dot"></span><span class="status-text">Offline</span>');
  root.dataset.state = 'offline';

  subscribe(({ online }, patch) => {
    if (!('online' in patch)) return;
    root.dataset.state = online ? 'online' : 'offline';
    root.querySelector('.status-text').textContent = online ? 'Online' : 'Offline';
  });

  return root;
}

// ---- Map ----
export function MapView(container) {
  const mapEl = el('div', 'map');
  container.append(mapEl, InfoCard(), StatusPill());

  const map = L.map(mapEl, { zoomControl: false, zoomSnap: 0.25 }).setView([11.5645, 104.91], 13);
  L.control.zoom({ position: 'topright' }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  }).addTo(map);

  const routes = createRoutesLayer(map);
  const places = createPlacesLayer(map);
  const transfers = createTransfersLayer(map);
  const stacked = window.matchMedia(STACKED_LAYOUT);

  // Frame the 400 m circles and any transfer points, leaving room for the sidebar on desktop.
  function fit(animate = false) {
    const bounds = L.latLngBounds(
      PRESETS[getState().preset].map(([, lat, lon]) => L.latLng(lat, lon).toBounds(SERVICE_RADIUS_M * 2)),
    );
    const extra = transfers.points();
    extra.forEach((p) => bounds.extend(p));
    const pad = Math.min(extra.length ? 70 : 40, map.getSize().y / 8);
    const side = stacked.matches ? 0 : document.querySelector('.sidebar')?.offsetWidth ?? 0;
    const opts = { paddingTopLeft: [pad + side, pad], paddingBottomRight: [pad, pad] };
    animate ? map.flyToBounds(bounds, { ...opts, duration: 0.8 }) : map.fitBounds(bounds, opts);
  }

  let refitTimer;
  new ResizeObserver(() => {
    map.invalidateSize();
    clearTimeout(refitTimer);
    refitTimer = setTimeout(() => fit(), 200);
  }).observe(container);

  subscribe(async (s, patch) => {
    if ('shownLines' in patch) routes.show(s.shownLines);
    if ('preset' in patch) {
      transfers.clear();
      places.draw(PRESETS[s.preset]);
      fit(true);
    } else if ('result' in patch && s.result?.grover?.lines) {
      await transfers.draw(s.result.grover.lines);
      fit(true);
    }
  });

  places.draw(PRESETS[getState().preset]);
  routes.show(getState().shownLines);
  fit();
  return map;
}
