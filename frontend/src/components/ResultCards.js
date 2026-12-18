// Three cards: brute force, random search, Grover's search.
import { formatPair, formatPercent, formatNumber } from "../lib/format.js";

function card(title, tag, rows) {
  const el = document.createElement("article");
  el.className = "card";

  const header = document.createElement("header");
  const h3 = document.createElement("h3");
  h3.textContent = title;
  const badge = document.createElement("span");
  badge.className = "tag";
  badge.textContent = tag;
  header.append(h3, badge);
  el.appendChild(header);

  for (const [label, value] of rows) {
    const row = document.createElement("div");
    row.className = "row";
    const name = document.createElement("span");
    name.textContent = label;
    const val = document.createElement("strong");
    val.textContent = value;
    row.append(name, val);
    el.appendChild(row);
  }
  return el;
}

// The comparison is Grover vs random search only.
// Brute force is the answer key: it says which pairs are valid, so it is shown
// as a reference line, not as a competitor.
export function renderResultCards(container, results) {
  const bf = results.brute_force ?? {};
  const rnd = results.random ?? {};
  const gr = results.grover ?? {};
  const valid = bf.valid_pairs ?? [];

  const key = document.createElement("p");
  key.className = "answer-key";
  key.textContent =
    `Answer key (brute force): ${valid.length} valid pair${valid.length === 1 ? "" : "s"}` +
    (valid.length ? ` · ${valid.map(formatPair).join(", ")}` : "");

  const cards = document.createElement("div");
  cards.className = "cards";
  cards.append(
    card("Random search", "Classical", [
      ["Average checks", formatNumber(rnd.avg_checks)],
      ["Runs", formatNumber(rnd.runs)],
    ]),
    card("Grover's search", "Quantum", [
      ["Top pair", formatPair(gr.top_pair)],
      ["Success rate", formatPercent(gr.success_rate)],
      ["Iterations", formatNumber(gr.iterations)],
      ["Shots", formatNumber(gr.shots)],
    ]),
  );

  container.replaceChildren(key, cards);
}
