import { API_URL, HEALTH_INTERVAL_MS, PRESET_IDS } from './config.js';

export async function checkHealth() {
  try {
    const res = await fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

export function watchHealth(onChange) {
  const tick = async () => onChange(await checkHealth());
  tick();
  return setInterval(tick, HEALTH_INTERVAL_MS);
}

async function request(path, options) {
  const res = await fetch(`${API_URL}${path}`, options);
  if (!res.ok) {
    const detail = await res.json().then((b) => b.detail, () => null);
    throw new Error(detail ?? `HTTP ${res.status}`);
  }
  return res.json();
}

export const getPreset = (preset) => request(`/presets/${PRESET_IDS[preset]}`);

export const runGrover = (preset, shots) =>
  request(`/presets/${PRESET_IDS[preset]}/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ shots }),
  });
