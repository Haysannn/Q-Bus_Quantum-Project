// TODO: implement
// Step 10: small display helpers. No quantum logic here, only text for the page.

// ["1", "5B"] -> "1 + 5B"
export function formatPair(pair) {
  if (!pair || pair.length !== 2) return "—";
  return `${pair[0]} + ${pair[1]}`;
}

// 0.912 -> "91.2%"
export function formatPercent(x) {
  if (typeof x !== "number" || Number.isNaN(x)) return "—";
  return `${(x * 100).toFixed(1)}%`;
}

// 384 -> "384 m", 2183 -> "2.18 km"
export function formatMeters(m) {
  if (typeof m !== "number") return "—";
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(2)} km`;
}

// 999 -> "999", 12.345 -> "12.3"
export function formatNumber(x) {
  if (typeof x !== "number") return "—";
  return Number.isInteger(x) ? String(x) : x.toFixed(1);
}

// Same two lines in either order? ["5B","1"] and ["1","5B"] -> true
export function samePair(a, b) {
  if (!a || !b) return false;
  return (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
}

// Turn a measured bitstring into a pair of line names, for the histogram labels.
// CONFIRM WITH VISAL + HAYSAN: Team-Tasks says Qiskit prints q5 first, so the
// LEFT 3 digits are the second line and the RIGHT 3 digits are the first line.
// lines = problem.lines (each has .code like "000" and .line like "1").
export function bitsToPair(bits, lines) {
  if (typeof bits !== "string" || bits.length !== 6) return null;
  const byCode = Object.fromEntries(lines.map((l) => [l.code, l.line]));
  const first = byCode[bits.slice(3)];
  const second = byCode[bits.slice(0, 3)];
  if (first === undefined || second === undefined) return null;
  return [first, second];
}
