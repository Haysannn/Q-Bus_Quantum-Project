import L from 'leaflet';
import { SERVES } from '../data/presets.js';
import { BUS_LINES } from '../data/busLines.js';
import { TRANSFER_GAP_M, TRANSFER_SPREAD_M, MAX_TRANSFERS } from './config.js';

export const ANSWER_STATES = 64;
export const MAX_ITERATIONS = 5;

export function validPairs(preset) {
  const places = Object.values(SERVES[preset]);
  const lines = BUS_LINES.map(([l]) => l);
  const pairs = [];
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      if (places.every((ls) => ls.has(lines[i]) || ls.has(lines[j]))) pairs.push([lines[i], lines[j]]);
    }
  }
  return pairs;
}

export function isValidAnswer(preset, lines) {
  return lines.length === 2 && validPairs(preset).some(([a, b]) => lines.includes(a) && lines.includes(b));
}

// The oracle marks both orders of each valid pair: M = 2 × pairs, out of 64 states.
export function groverTheory(preset) {
  const marked = validPairs(preset).length * 2;
  const theta = Math.asin(Math.sqrt(marked / ANSWER_STATES));
  const rate = (r) => Math.sin((2 * r + 1) * theta) ** 2;
  let best = 0;
  for (let r = 1; r <= MAX_ITERATIONS; r++) if (rate(r) > rate(best)) best = r;
  return { marked, best, rate };
}

// Closest stop pairs between the answer lines, at most one per neighbourhood.
export function findTransfers(stops, lines) {
  const at = (s) => L.latLng(s.lat, s.lon);
  const found = [];
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const a = stops.filter((s) => s.line === lines[i]);
      const b = stops.filter((s) => s.line === lines[j]);
      for (const sa of a) {
        for (const sb of b) {
          const gap = at(sa).distanceTo(at(sb));
          if (gap <= TRANSFER_GAP_M) found.push({ sa, sb, gap });
        }
      }
    }
  }

  found.sort((x, y) => x.gap - y.gap);
  const picked = [];
  for (const t of found) {
    if (picked.length === MAX_TRANSFERS) break;
    if (picked.every((p) => at(p.sa).distanceTo(at(t.sa)) > TRANSFER_SPREAD_M)) picked.push(t);
  }

  return picked.map(({ sa, sb, gap }) => ({
    from: sa.line,
    to: sb.line,
    name: sa.name,
    gap,
    lat: (sa.lat + sb.lat) / 2,
    lon: (sa.lon + sb.lon) / 2,
  }));
}
