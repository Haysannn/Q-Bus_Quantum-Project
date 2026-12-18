export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
export const HEALTH_INTERVAL_MS = 10000;

// The API numbers presets 0–4; the data files use 0, A, B, C, D.
export const PRESET_IDS = { 0: 0, A: 1, B: 2, C: 3, D: 4 };
export const GROVER_SHOTS = [256, 1024, 2048];

export const SERVICE_RADIUS_M = 400;
export const TRANSFER_GAP_M = 150;
export const TRANSFER_SPREAD_M = 500;
export const MAX_TRANSFERS = 3;

export const STACKED_LAYOUT = '(max-width: 860px)';
export const COMPACT_SCREEN = '(max-width: 860px), (max-height: 560px)';
