export function formatPair(pair) {
  if (!pair || pair.length !== 2) return "—";
  return `${pair[0]} + ${pair[1]}`;
}

export function formatPercent(x) {
  if (typeof x !== "number" || Number.isNaN(x)) return "—";
  return `${(x * 100).toFixed(1)}%`;
}

export function formatMeters(m) {
  if (typeof m !== "number") return "—";
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(2)} km`;
}

export function formatNumber(x) {
  if (typeof x !== "number") return "—";
  return Number.isInteger(x) ? String(x) : x.toFixed(1);
}

export function samePair(a, b) {
  if (!a || !b) return false;
  return (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
}

export function bitsToPair(bits, lines) {
  if (typeof bits !== "string" || bits.length !== 6) return null;
  const byCode = Object.fromEntries(lines.map((l) => [l.code, l.line]));
  const first = byCode[bits.slice(3)];
  const second = byCode[bits.slice(0, 3)];
  if (first === undefined || second === undefined) return null;
  return [first, second];
}
