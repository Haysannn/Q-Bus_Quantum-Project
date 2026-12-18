import L from 'leaflet';
import { SERVES } from '../data/presets.js';
import { BUS_LINES } from '../data/busLines.js';
import { TRANSFER_GAP_M, TRANSFER_SPREAD_M, MAX_TRANSFERS } from './config.js';

export const ANSWER_STATES = 64;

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
  const best = marked ? Math.max(0, Math.round(Math.PI / (4 * theta) - 0.5)) : 0;
  return { marked, best, rate };
}

function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Same algorithm as backend random_search.py: shuffle the 28 pairs, check until one is valid.
export function randomSearchTrials(preset, runs, seed) {
  const lines = BUS_LINES.map(([l]) => l);
  const candidates = [];
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) candidates.push([lines[i], lines[j]]);
  const valid = new Set(validPairs(preset).map((p) => p.join('|')));
  const rand = seededRandom(seed);

  let totalChecks = 0, successes = 0, firstFound = null;
  for (let run = 0; run < runs; run++) {
    const order = [...candidates];
    for (let k = order.length - 1; k > 0; k--) {
      const r = Math.floor(rand() * (k + 1));
      [order[k], order[r]] = [order[r], order[k]];
    }
    const hit = order.findIndex((p) => valid.has(p.join('|')));
    totalChecks += hit === -1 ? order.length : hit + 1;
    if (hit !== -1) {
      successes++;
      firstFound ??= order[hit];
    }
  }
  return { lines: firstFound ?? [], checks: totalChecks / runs, success_rate: successes / runs, runs };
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
