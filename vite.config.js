import { defineConfig } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
  server: {
    historyApiFallback: true,
    proxy: {
      '/api/files': {
        target: 'http://localhost:8086',
        changeOrigin: true,
      },
      '/api/opportunities': {
        target: 'http://localhost:8089',
        changeOrigin: true,
      },
      '/api/clients': {
        target: 'http://localhost:8084',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/clients/, ''),
      },
      '/api/comms': {
        target: 'http://localhost:8085',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/comms/, ''),
      },
      '/api/leads': {
        target: 'http://localhost:8082',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/leads/, '/api/v1/leads'),
      },
      '/api/approvals': {
        target: 'http://localhost:8082',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/approvals/, '/api/v1/approvals'),
      },
      '/api/dashboard': {
        target: 'http://localhost:8082',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/dashboard/, '/api/v1/dashboard'),
      },
      '/api/organizations': {
        target: 'http://localhost:8082',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/organizations/, '/api/v1/organizations'),
      },
      '/api/auth': {
        target: 'http://localhost:8092',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/auth/, '/user-mgmt/api/auth'),
      },
      '/api/users': {
        target: 'http://localhost:8092',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/users/, '/user-mgmt/api/users'),
      },
      '/api/inq': {
        target: 'http://localhost:8081',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/inq/, '/api/v1'),
      },
      '/api/notifications': {
        target: 'http://localhost:8088',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/notifications/, '/api/v1/notifications'),
      },
    },
  }
})