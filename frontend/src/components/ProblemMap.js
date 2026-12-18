const LINE_COLORS = {
  "1": "#e6194b",
  "2": "#f58231",
  "3": "#3cb44b",
  "4": "#911eb4",
  "5B": "#4363d8",
  "8": "#9a6324",
  "12": "#f032e6",
  "13": "#008080",
};

function colorOf(line) {
  return LINE_COLORS[line] ?? "#64748b";
}

export function renderMap(elementId, problem, busLines, pair = []) {
  if (typeof L === "undefined") throw new Error("Leaflet did not load");

  const map = L.map(elementId, { scrollWheelZoom: false });

  const points = problem.places.map((p) => [p.lat, p.lon]);
  if (points.length) map.fitBounds(points, { padding: [80, 80] });
  else map.setView([11.5564, 104.9282], 12);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    className: "muted-tiles",
    attribution: "&copy; OpenStreetMap contributors · Stops: ODC 2018 · Roads: OSRM",
  }).addTo(map);

  const groups = {};
  for (const line of Object.keys(LINE_COLORS)) groups[line] = L.layerGroup().addTo(map);

  const highlighted = (line) => pair.length === 0 || pair.includes(line);

  for (const f of busLines.features) {
    const { kind, line, variant } = f.properties;
    const group = groups[line];
    if (!group) continue;
    const color = colorOf(line);

    if (kind === "route") {
      const latlngs = f.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
      L.polyline(latlngs, {
        color,
        weight: highlighted(line) ? 5 : 3,
        opacity: highlighted(line) ? 0.9 : 0.5,
      })
        .bindTooltip(`Line ${variant} · ${f.properties.km} km`, { sticky: true })
        .addTo(group);
    } else {
      const [lon, lat] = f.geometry.coordinates;
      L.circleMarker([lat, lon], {
        radius: 3,
        color,
        weight: 1,
        fillColor: "#fff",
        fillOpacity: 1,
        opacity: highlighted(line) ? 1 : 0.4,
      })
        .bindTooltip(`${f.properties.name}<br><small>Line ${variant}, stop ${f.properties.number}</small>`)
        .addTo(group);
    }
  }

  for (const place of problem.places) {
    const latlng = [place.lat, place.lon];

    L.circle(latlng, {
      radius: problem.radius_m,
      color: "#0f172a",
      weight: 1.5,
      dashArray: "4 4",
      fillOpacity: 0.06,
    }).addTo(map);

    L.marker(latlng)
      .addTo(map)
      .bindTooltip(place.name, { permanent: true, direction: "top", offset: [-15, -12] });
  }

  addLegend(map, groups, pair);
  return map;
}

function addLegend(map, groups, pair) {
  const legend = L.control({ position: "topright" });

  legend.onAdd = () => {
    const box = L.DomUtil.create("div", "map-legend");
    L.DomEvent.disableClickPropagation(box);

    const title = document.createElement("strong");
    title.textContent = "Bus lines";
    box.appendChild(title);

    const lines = Object.keys(groups).sort((a, b) => pair.includes(b) - pair.includes(a));
    for (const line of lines) {
      const label = document.createElement("label");
      if (pair.includes(line)) label.classList.add("answer");

      const check = document.createElement("input");
      check.type = "checkbox";
      check.checked = true;
      check.addEventListener("change", () => {
        if (check.checked) groups[line].addTo(map);
        else map.removeLayer(groups[line]);
      });

      const swatch = document.createElement("span");
      swatch.className = "swatch";
      swatch.style.background = colorOf(line);

      label.append(check, swatch, `Line ${line}`);
      box.appendChild(label);
    }

    if (pair.length) {
      const note = document.createElement("p");
      note.textContent = `Bold: ${pair.join(" + ")}`;
      box.appendChild(note);
    }
    return box;
  };

  legend.addTo(map);
}
