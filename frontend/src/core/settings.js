import { GROVER_SHOTS } from './config.js';

const STORAGE_KEY = 'qbus-settings';

export const DEFAULTS = {
  grover: { shots: 1024 },
  random: { runs: 1000, seed: 42 },
};

let settings = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
    const grover = { shots: +saved.grover?.shots };
    return {
      grover: GROVER_SHOTS.includes(grover.shots) ? grover : { ...DEFAULTS.grover },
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
