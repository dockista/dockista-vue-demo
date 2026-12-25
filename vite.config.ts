import { existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const root = import.meta.dirname
// The start page, and every folder with a page of its own.
const pages = ['.', ...readdirSync(root)].map((dir) => resolve(root, dir, 'index.html')).filter((file) => existsSync(file))

export default defineConfig({
  plugins: [vue()],
  // The build works under any path.
  base: './',
  build: { rollupOptions: { input: [...new Set(pages)] } },
  server: { port: 5173 },
})
