export const USE_MOCK = true;
export const API_BASE = "http://localhost:8000";

const MOCK_FILES = {
  "/api/problem": "../mock/problem.json",
  "/api/results": "../mock/results.json",
};

export async function getJSON(path) {
  const url = USE_MOCK ? MOCK_FILES[path] : API_BASE + path;
  if (!url) throw new Error(`No mock file for ${path}`);
  return fetchJSON(url);
}

export async function getStaticJSON(url) {
  return fetchJSON(url);
}

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json();
}
