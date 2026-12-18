// Table: one row per bus line, one column per place.
// A blue cell means the line has a stop within radius_m of that place.
import { formatMeters } from "../lib/format.js";

export function renderLineTable(container, problem) {
  const places = problem.places.map((p) => p.name);

  const table = document.createElement("table");
  table.className = "line-table";

  const head = table.createTHead().insertRow();
  for (const title of ["Code", "Line", ...places]) {
    const th = document.createElement("th");
    th.textContent = title;
    head.appendChild(th);
  }

  const body = table.createTBody();
  for (const line of problem.lines) {
    const row = body.insertRow();

    const code = row.insertCell();
    code.className = "code";
    code.textContent = line.code;

    row.insertCell().textContent = line.line;

    for (const place of places) {
      const cell = row.insertCell();
      const serves = Boolean(line.serves?.[place]);
      if (serves) cell.classList.add("yes");
      cell.textContent = serves ? "✓" : "–";

      const dist = document.createElement("span");
      dist.className = "dist";
      dist.textContent = formatMeters(line.distance_m?.[place]);
      cell.appendChild(dist);
    }
  }

  const caption = table.createCaption();
  caption.className = "note";
  caption.style.captionSide = "bottom";
  caption.textContent = `✓ = a stop within ${problem.radius_m} m (straight line)`;

  container.replaceChildren(table);
}
