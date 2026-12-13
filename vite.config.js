import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: '/tathkirat/',
  plugins: [preact()],
  build: { target: 'es2020' },
});
