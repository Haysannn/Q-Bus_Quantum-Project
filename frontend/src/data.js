const csvFiles = import.meta.glob('../../backend/src/shared/data/*.csv', {
  query: '?raw',
  import: 'default',
  eager: true,
});

function readCsv(name) {
  const text = csvFiles[`../../backend/src/shared/data/${name}.csv`];
  const [header, ...rows] = text.trim().split(/\r?\n/).map(splitCsvLine);
  return { header, rows };
}

function splitCsvLine(line) {
  return line.match(/("([^"]|"")*"|[^,]*)(,|$)/g).slice(0, -1).map((c) =>
    c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'),
  );
}

export const PRESET_KEYS = ['0', 'A', 'B', 'C', 'D'];

export const PRESETS = Object.fromEntries(
  PRESET_KEYS.map((k) => [k, readCsv(`places_${k}`).rows.map(([name, lat, lon]) => [name, +lat, +lon])]),
);

// SERVES[preset][place] = Set of lines with a stop within 400 m, per the line table.
export const SERVES = Object.fromEntries(
  PRESET_KEYS.map((k) => {
    const { header, rows } = readCsv(`line_table_${k}`);
    const places = header.slice(2);
    return [k, Object.fromEntries(places.map((p, i) => [p, new Set(rows.filter((r) => r[i + 2] === '1').map((r) => r[1]))]))];
  }),
);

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
