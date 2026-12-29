import { defineConfig } from 'vite'

const proxy = {
  '/api/v1': {
    target: process.env.NOTEMIND_BACKEND || 'http://127.0.0.1:8080',
    changeOrigin: true
  }
}
export default defineConfig({server:{proxy},preview:{proxy}})
