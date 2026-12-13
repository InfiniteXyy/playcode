import type { Language } from '@browserrun/sandrun'
import { assets, type Runner } from './types'

export function sandbox(language: Language): Runner {
  return async ({ code, write, signal }) => {
    // Sandrun serializes its worker with Function.toString(). Keep the upstream
    // ESM intact so dev-server import helpers don't leak into the sandbox.
    const { createRunner }: typeof import('@browserrun/sandrun') = await import(
      /* @vite-ignore */ assets('sandrun/index.js')
    )
    signal.throwIfAborted()
    const runner = createRunner({
      ruby: 'cruby',
      runtimes: {
        sucrase: assets('sandrun/sucrase.js'),
        wasi: assets('sandrun/wasi.js'),
        go: assets('go/'),
        java: assets('java/'),
        ruby: assets('ruby/'),
        rubyjs: assets('ruby/'),
      },
    })
    const dispose = () => runner.dispose()
    signal.addEventListener('abort', dispose)
    try {
      const result = await runner.run({ language, code, onOutput: (_, text) => write(text) })
      if (result.error) throw new Error(result.error)
      if (result.exitCode !== 0) throw new Error(`Exited with code ${result.exitCode}`)
    } finally {
      signal.removeEventListener('abort', dispose)
      dispose()
    }
  }
}
