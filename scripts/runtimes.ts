import { createHash } from 'node:crypto'
import { globSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { runtimeFetch } from '../src/runtime/cache.ts'

const runtimeHashes: Record<string, string> = {}

export function hashesFor(...folders: string[]) {
  return Object.fromEntries(Object.entries(runtimeHashes).filter(([path]) => folders.includes(path.split('/')[0])))
}

// Retain the compilers' relative asset paths. None of these URLs are fetched until Run.
function copy(root: string, pattern: string, dest: string) {
  // Miri ships content-named artifacts and manages its own cache.
  if (dest !== 'licenses' && dest !== 'rust') {
    for (const file of globSync(pattern, { cwd: root })) {
      const path = dest + '/' + file.replaceAll('\\', '/')
      if (
        !/\.(?:wasm|gz(?:\.\d+)?|zip|bin|dat|json)$/.test(path) &&
        !/^(?:java|ruby)\/|^sandrun\/(wasi|sucrase)\.js$/.test(path)
      )
        continue
      runtimeHashes[path] = createHash('sha256')
        .update(readFileSync(join(root, file)))
        .digest('base64')
    }
  }
  return {
    src: `${root}/${pattern}`,
    dest: 'runtimes/' + dest,
    rename: { stripBase: root.split('/').length },
  }
}

// These workers are shipped as classic scripts, outside the Vite module graph.
function cacheWorker(source: string, root: string, folders: string[]) {
  const hashes = hashesFor(...folders)
  return `self.fetch = (${runtimeFetch.toString()})(new URL("${root}", self.location.href).href, ${JSON.stringify(hashes)});\n${source}`
}

function replaceOnce(code: string, anchor: string, replacement: string) {
  const parts = code.split(anchor)
  if (parts.length !== 2) throw new Error(`Unexpected runtime source. Check the adapter for ${anchor}`)
  return parts.join(replacement)
}

// Sandrun 0.4 serializes workerMain into an opaque iframe. Pass only the
// selected engine's public files through its existing run message.
function sandrun(source: string, file: string) {
  if (basename(file) === 'runner.js') {
    return replaceOnce(source, 'type: "run",', 'type: "run", resources: options.resources,')
  }
  if (basename(file) !== 'worker.js') return source
  source = replaceOnce(source, 'const scope = self;', 'const scope = self; let resources;')
  source = replaceOnce(source, 'const msg = event.data;', 'const msg = event.data; resources = msg.resources;')
  source = replaceOnce(
    source,
    'const response = await nativeFetch(input, init);',
    `
    if (resources?.[input]) return new Response(resources[input]);
    const response = await nativeFetch(input, init);`,
  )
  source = replaceOnce(
    source,
    'const importUrl = (url) =>',
    `
    const importUrl = async (url) => {
      const file = resources?.[url];
      if (!file) return importRemote(url);
      const local = URL.createObjectURL(file);
      try { return await importRemote(local); }
      finally { URL.revokeObjectURL(local); }
    };
    const importRemote = (url) =>`,
  )
  return replaceOnce(source, 'scope.importScripts(job.runtimes.rubyjs', 'await importUrl(job.runtimes.rubyjs')
}

export const runtimeAssets = [
  copy('node_modules/@ai-ecoverse/wasi-ftlc/bin', 'ftlc.wasm', 'ftlc'),
  copy(
    'node_modules/@live-codes/kotlin-wasm/assets',
    'js/{*.json,*.gz,*.gz.*,libraries/*,kotlin-compiler-image.js}',
    'kotlin',
  ),
  {
    ...copy('node_modules/@live-codes/kotlin-wasm/assets', 'js/kotlin-compiler-worker.js', 'kotlin'),
    transform: (source: string) =>
      replaceOnce(
        source,
        'const realFetch = self.fetch.bind(self);',
        `
      const realFetch = url => new Promise((resolve, reject) => {
        const {port1, port2} = new MessageChannel();
        port1.onmessage = ({data}) => {
          port1.close();
          if (data) resolve(new Response(data));
          else reject(new Error('Could not load ' + url));
        };
        self.postMessage({type:'asset', url:String(url)}, [port2]);
      });`,
      ),
  },
  copy('node_modules/@live-codes/kotlin-wasm/dist', 'kotlin-wasm.global.js', 'kotlin'),
  copy('node_modules/@live-codes/swift-wasm', 'toolchain/**/*', 'swift'),
  {
    ...copy('node_modules/@live-codes/swift-wasm', 'dist/*.js', 'swift'),
    transform: (source: string, file: string) =>
      file.endsWith('.worker.iife.js') ? cacheWorker(source, '../../', ['swift']) : source,
  },
  {
    src: 'src/runtime/compiler-worker.js',
    dest: 'runtimes',
    rename: { stripBase: true as const },
    transform: (source: string) => cacheWorker(source, './', ['kotlin']),
  },
  copy('node_modules/@live-codes/rust-wasm/dist', 'worker.iife.js', 'rust'),
  copy('node_modules/@live-codes/wasm-rustc', '{bin,lib}/**/*', 'rust'),
  copy('node_modules/@live-codes/blazor-wasm', '{_framework/**/*,blazor-wasm.js,refs.zip}', 'csharp'),
  copy('src/languages/csharp', 'host.html', 'csharp'),
  { ...copy('node_modules/@browserrun/sandrun/dist', '*.js', 'sandrun'), transform: sandrun },
  copy('node_modules/@browserrun/sandrun/dist/runtimes', '{wasi,sucrase}.js', 'sandrun'),
  copy('node_modules/@browserrun/go', 'yaegi.wasm', 'go'),
  copy('node_modules/@browserrun/java', '*.{bin,js,wasm}', 'java'),
  copy('node_modules/@ruby/3.4-wasm-wasi/dist', 'ruby+stdlib.wasm', 'ruby/dist'),
  copy('node_modules/@ruby/wasm-wasi/dist', 'browser.umd.js', 'ruby/dist'),
  copy('node_modules/pyodide', '{*.mjs,*.wasm,pyodide-lock.json,python_stdlib.zip}', 'python'),
  copy('node_modules/@php-wasm/web-8-5', '{jspi,asyncify}/{php_8_5.js,*/php_8_5.wasm}', 'php'),
  copy('node_modules/wasmoon/dist', 'glue.wasm', 'lua'),
  copy('node_modules', '@ai-ecoverse/wasi-ftlc/{LICENSE,THIRD-PARTY-NOTICES.md}', 'licenses'),
  copy('node_modules', '@bjorn3/browser_wasi_shim/LICENSE-MIT', 'licenses'),
  copy(
    'node_modules',
    '@live-codes/{blazor,kotlin,swift}-wasm/{LICENSE,NOTICE,THIRD-PARTY-NOTICES.md,licenses/*}',
    'licenses',
  ),
  copy('node_modules', '@browserrun/{go,java,sandrun}/{LICENSE,NOTICE.md,THIRD_PARTY_NOTICES.md}', 'licenses'),
  copy('node_modules', '@php-wasm/web-8-5/LICENSE', 'licenses'),
]
