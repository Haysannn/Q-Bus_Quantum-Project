// TODO: implement
// Step 2: one place that decides where data comes from.
// While the backend is not ready, USE_MOCK = true reads the files in ../mock/.
// When routes.py serves the real endpoints, set USE_MOCK = false.

export const USE_MOCK = true;
export const API_BASE = "http://localhost:8000";

// Paths are relative to the PAGE (pages/index.html), not to this file.
const MOCK_FILES = {
  "/api/problem": "../mock/problem.json",
  "/api/results": "../mock/results.json",
};

export async function getJSON(path) {
  const url = USE_MOCK ? MOCK_FILES[path] : API_BASE + path;
  if (!url) throw new Error(`No mock file for ${path}`);

  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json();
}
