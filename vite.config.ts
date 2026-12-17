/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/warikan-memo/',
  test: {
    environment: 'jsdom',
    passWithNoTests: true,
  },
});
