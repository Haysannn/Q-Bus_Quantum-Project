// Map of the places, each with a circle showing the service radius.
// Uses the global `L` from the Leaflet <script> in index.html.

export function renderMap(elementId, problem) {
  if (typeof L === "undefined") throw new Error("Leaflet did not load");

  const map = L.map(elementId, { scrollWheelZoom: false });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(map);

  const points = [];
  for (const place of problem.places) {
    const latlng = [place.lat, place.lon];
    points.push(latlng);

    L.circle(latlng, {
      radius: problem.radius_m,
      color: "#2563eb",
      weight: 1,
      fillOpacity: 0.1,
    }).addTo(map);

    L.marker(latlng).addTo(map).bindTooltip(place.name, { permanent: true, direction: "top", offset: [-15, -12] });
  }

  if (points.length) map.fitBounds(points, { padding: [40, 40] });
  return map;
}
