import { defineConfig } from 'vite'
import headers from './scripts/headers.json' with { type: 'json' }

// Send the policy on worker responses too. A page-only meta tag would leave
// the model worker free to contact the SDK's external logging endpoint.
const policy = headers['Content-Security-Policy']
export default defineConfig({
  build: {
    rolldownOptions: { input: ['index.html', 'diagnostics.html'] }
  },
  server: { headers: { ...headers, 'Content-Security-Policy': policy.replace(
    "connect-src 'self'", "connect-src 'self' ws://localhost:5173"
  ) } },
  preview: { headers }
})
