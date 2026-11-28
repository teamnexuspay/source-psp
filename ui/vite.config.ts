import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev server on :5173; /api and /v3/api-docs go to the Spring Boot service on :8081.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8081',
      '/v3/api-docs': 'http://localhost:8081',
    },
  },
})
