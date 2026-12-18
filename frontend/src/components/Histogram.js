// Bar chart of Grover's measured bitstrings.
// Blue = a pair that brute force says is valid, grey = everything else.
// Uses the global `Chart` from the Chart.js <script> in index.html.
import { bitsToPair, formatPair, samePair } from "../lib/format.js";

const BLUE = "#2563eb";
const GREY = "#cbd5e1";

let chart = null;

export function renderHistogram(canvasId, results, problem) {
  if (typeof Chart === "undefined") throw new Error("Chart.js did not load");

  const shots = results.grover?.shots ?? 0;
  const valid = results.brute_force?.valid_pairs ?? [];
  const entries = Object.entries(results.grover?.counts ?? {}).sort((a, b) => b[1] - a[1]);

  const labels = [];
  const colors = [];
  for (const [bits] of entries) {
    const pair = bitsToPair(bits, problem.lines);
    labels.push(pair ? `${formatPair(pair)} (${bits})` : bits);
    colors.push(pair && valid.some((v) => samePair(v, pair)) ? BLUE : GREY);
  }

  if (chart) chart.destroy();
  chart = new Chart(document.getElementById(canvasId), {
    type: "bar",
    data: {
      labels,
      datasets: [{ label: "Counts", data: entries.map(([, n]) => n), backgroundColor: colors }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) =>
              shots ? `${ctx.parsed.y} of ${shots} shots (${((ctx.parsed.y / shots) * 100).toFixed(1)}%)` : `${ctx.parsed.y}`,
          },
        },
      },
      scales: {
        y: { beginAtZero: true, title: { display: true, text: "Counts" } },
        x: { title: { display: true, text: "Measured pair (bitstring)" } },
      },
    },
  });
  return chart;
}
