import { createReadStream, globSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Connect } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import Icons from 'unplugin-icons/vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import { hashesFor, runtimeAssets } from './scripts/runtimes.ts'
import { staticPages } from './scripts/pages.tsx'
import { previewImage } from './src/site.ts'

const base = process.env.GH_PAGES ? '/playcode/' : '/'
const runtimePath = base + 'runtimes'

// Sandrun and sandboxed compiler workers load public assets from an opaque origin.
const cors: Connect.NextHandleFunction = (_, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  next()
}

export default defineConfig({
  base,
  define: {
    __RUNTIME_HASHES__: JSON.stringify(hashesFor('ftlc', 'go', 'java', 'ruby', 'sandrun', 'lua', 'python', 'php')),
    __CSHARP_HASHES__: JSON.stringify(hashesFor('csharp')),
  },
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src'),
      // y-monaco still imports the pre-0.58 editor API path.
      'monaco-editor/esm/vs/editor/editor.api.js': 'monaco-editor/editor',
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    Icons({ compiler: 'jsx', jsx: 'react' }),
    staticPages(),
    {
      name: 'runtime-assets',
      configureServer(server) {
        server.middlewares.use(runtimePath, cors)
      },
      configurePreviewServer(server) {
        server.middlewares.use(runtimePath, cors)
        // Vite preview treats .gz as HTTP content encoding. The compilers verify
        // and inflate these archives themselves, so send the original bytes.
        const cwd = resolve(server.config.build.outDir, 'runtimes')
        const archives = new Set(globSync('**/*.gz', { cwd }).map((path) => path.replaceAll('\\', '/')))
        server.middlewares.use(runtimePath, (req, res, next) => {
          const file = req.url?.split('?')[0].slice(1)
          if (!file || !archives.has(file)) return next()
          res.setHeader('Content-Type', 'application/gzip')
          createReadStream(resolve(cwd, file)).on('error', next).pipe(res)
        })
      },
    },
    viteStaticCopy({ targets: [...runtimeAssets, { src: previewImage, dest: '.' }] }),
  ],
  // Discover worker-only packages before the first run to avoid a dev-server reload mid-program.
  optimizeDeps: { include: ['@bjorn3/browser_wasi_shim', '@php-wasm/universal', 'wasmoon'] },
  build: {
    assetsInlineLimit: 0,
    reportCompressedSize: false,
    license: { fileName: 'licenses/bundled.md' },
  },
  worker: { format: 'es' },
})
