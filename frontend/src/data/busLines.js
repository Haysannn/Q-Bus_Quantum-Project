import busLinesUrl from './bus_lines.geojson?url';

export const BUS_LINES = [
  ['1', '#2563eb'],
  ['2', '#ea580c'],
  ['3', '#9333ea'],
  ['4', '#dc2626'],
  ['5B', '#0891b2'],
  ['8', '#db2777'],
  ['12', '#ca8a04'],
  ['13', '#4f46e5'],
];

export const LINE_COLORS = Object.fromEntries(BUS_LINES);

let network;

export function loadNetwork() {
  network ??= fetch(busLinesUrl)
    .then((res) => res.json())
    .then(({ features }) => {
      const routes = [];
      const stops = [];
      for (const f of features) {
        const { kind, line, name } = f.properties;
        if (!LINE_COLORS[line]) continue;
        if (kind === 'route') {
          routes.push({ line, latlngs: f.geometry.coordinates.map(([lon, lat]) => [lat, lon]) });
        } else {
          const [lon, lat] = f.geometry.coordinates;
          stops.push({ line, name: name.replace(/\\+/g, ' / '), lat, lon });
        }
      }
      return { routes, stops };
    });
  return network;
}
