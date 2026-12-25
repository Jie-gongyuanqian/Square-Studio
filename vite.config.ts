import { defineConfig,type ViteDevServer,type PreviewServer } from 'vite'
import { agentBridge } from './scripts/studio-bridge.mjs'

function installBridge(server:ViteDevServer|PreviewServer){
  server.middlewares.use(agentBridge())
}
export default defineConfig({
  base: './',
  plugins:[{name:'square-agent',configureServer:installBridge,configurePreviewServer:installBridge}],
  build: { chunkSizeWarningLimit: 800, rollupOptions: { output: {
    manualChunks(id) {
      if (id.includes('/three/build/')) return 'three'
      if (id.includes('/node_modules/') && !id.includes('/three/')) return 'qr'
    }
  } } }
})
