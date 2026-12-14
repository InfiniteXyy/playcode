import type { Language } from '@browserrun/sandrun'
import { runtimeFiles } from './files'
import { reusable } from './reusable'
import { assets, type Runner } from './types'

const files: Partial<Record<Language, string[]>> = {
  go: ['go/yaegi.wasm', 'sandrun/wasi.js'],
  java: [
    'java/compiler.wasm-runtime.js',
    'java/compiler.wasm',
    'java/compile-classlib-teavm.bin',
    'java/runtime-classlib-teavm.bin',
  ],
  ruby: ['ruby/dist/browser.umd.js', 'ruby/dist/ruby+stdlib.wasm'],
  typescript: ['sandrun/sucrase.js'],
}

async function createSandbox(language: Language, signal: AbortSignal) {
  // Sandrun serializes its worker with Function.toString(). Keep the upstream
  // ESM intact so dev-server import helpers don't leak into the sandbox.
  const [{ createRunner }, resources] = await Promise.all([
    import(/* @vite-ignore */ assets('sandrun/index.js')) as Promise<typeof import('@browserrun/sandrun')>,
    runtimeFiles(files[language] ?? [], signal),
  ])
  signal.throwIfAborted()
  const options = {
    resources,
    ruby: 'cruby' as const,
    runtimes: {
      sucrase: assets('sandrun/sucrase.js'),
      wasi: assets('sandrun/wasi.js'),
      go: assets('go/'),
      java: assets('java/'),
      ruby: assets('ruby/'),
      rubyjs: assets('ruby/'),
    },
  }
  return createRunner(options)
}

export function sandbox(language: Language): Runner {
  // Sandrun keeps compiled modules in the frame, with a fresh VM per run
  // and disposable workers for JavaScript and TypeScript.
  return reusable(
    (signal) => createSandbox(language, signal),
    async (runner, { code, write }) => {
      const result = await runner.run({ language, code, onOutput: (_, text) => write(text) })
      if (result.error) throw new Error(result.error)
      if (result.exitCode !== 0) return `Exited with code ${result.exitCode}`
    },
    (runner) => runner.dispose(),
  )
}
