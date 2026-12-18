import { groverTheory } from './logic.js';

const STORAGE_KEY = 'qbus-settings';

export const DEFAULTS = {
  grover: { iterMode: 'auto', iterations: 2, shots: 1024, seed: 42 },
  random: { runs: 1000, seed: 42 },
};

let settings = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
    return {
      grover: { ...DEFAULTS.grover, ...saved.grover },
      random: { ...DEFAULTS.random, ...saved.random },
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));

export const readSettings = (algorithm) => settings[algorithm];

export function updateSetting(algorithm, key, value) {
  settings[algorithm][key] = value;
  save();
}

export function resetSettings() {
  settings = structuredClone(DEFAULTS);
  save();
}

// What gets sent to the backend, with "automatic" iterations resolved for the preset.
export function runSettings(algorithm, preset) {
  if (algorithm !== 'grover') return { ...settings[algorithm] };
  const g = settings.grover;
  const iterations = g.iterMode === 'auto' ? groverTheory(preset).best : g.iterations;
  return { iterations, shots: g.shots, seed: g.seed };
}
