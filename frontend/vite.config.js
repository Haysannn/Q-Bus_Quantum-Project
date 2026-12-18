import { defineConfig } from 'vite';

// Lets the frontend read the shared CSVs in backend/src/shared/data.
export default defineConfig({
  server: { fs: { allow: ['..'] } },
});
