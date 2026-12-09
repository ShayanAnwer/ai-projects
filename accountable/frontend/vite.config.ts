/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiPort = process.env.VITE_API_PORT ?? '8000'
const port = Number(process.env.VITE_PORT ?? 5173)
const proxy = { '/api': `http://127.0.0.1:${apiPort}` }

export default defineConfig({
  plugins: [react()],
  server: { port, strictPort: true, proxy },
  // `vite preview` serves the end-to-end tests a production build (see serve:e2e).
  preview: { port, strictPort: true, proxy },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
