import { API_URL, HEALTH_INTERVAL_MS } from './config.js';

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

export async function solve(preset, algorithm, settings) {
  const res = await fetch(`${API_URL}/solve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preset, algorithm, settings }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
